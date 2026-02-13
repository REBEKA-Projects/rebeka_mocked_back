import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { CheckoutsRepo } from "../db/repos/checkouts.repo";
import { TokensRepo } from "../db/repos/tokens.repo";
import { registerToken } from "../services/tokens.service";
import { requireInternal } from "../auth/require-internal";
import { NotFoundError } from "../domain/errors";
import { AddressSchema } from "../domain/dtos";

const InternalTokensBodySchema = z.object({
  tokenAddress: AddressSchema,
  distributorAddress: z.union([AddressSchema, z.null()]).optional(),
  name: z.string().min(1),
  symbol: z.string().min(1),
  totalSupply: z.union([z.bigint(), z.string(), z.number()]),
  decimals: z.number().int().min(0).optional(),
});

export async function internalRoutes(
  app: FastifyInstance,
  _opts: FastifyPluginOptions,
): Promise<void> {
  app.addHook("preHandler", requireInternal);

  /**
   * GET /internal/kyc/status?reportId=...
   * Returns KYC approval status for CRE (e.g. kyc_allowlist workflow).
   */
  app.get<{ Querystring: { reportId?: string } }>("/kyc/status", async (request, reply) => {
    const reportId = request.query.reportId;
    if (!reportId || typeof reportId !== "string") {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Query parameter reportId is required",
      });
    }

    const report = await prisma.kycReport.findUnique({
      where: { reportId },
    });

    if (!report) {
      throw new NotFoundError("KYC report not found", { reportId });
    }

    return reply.status(200).send({
      reportId: report.reportId,
      status: report.status,
      isApproved: report.isApproved,
    });
  });

  /**
   * GET /internal/stripe/verify?paymentIntentId=...
   * Returns payment verified + metadata for CRE (e.g. stripe_mint workflow).
   */
  app.get<{ Querystring: { paymentIntentId?: string } }>(
    "/stripe/verify",
    async (request, reply) => {
      const paymentIntentId = request.query.paymentIntentId;
      if (!paymentIntentId || typeof paymentIntentId !== "string") {
        return reply.status(400).send({
          code: "VALIDATION_ERROR",
          message: "Query parameter paymentIntentId is required",
        });
      }

      const op = await CheckoutsRepo.getByPaymentIntentId(paymentIntentId);
      if (!op) {
        throw new NotFoundError("Payment intent not found", { paymentIntentId });
      }

      const verified = op.status === "PAID" || op.status === "MINTING" || op.status === "MINTED";

      return reply.status(200).send({
        verified,
        paymentIntentId,
        status: op.status,
        metadata: {
          userId: op.userId,
          wallet: op.user.wallet,
          tokenAddress: op.token.tokenAddress,
          reservationId: op.id,
          amount: op.amount.toString(),
        },
      });
    },
  );

  /**
   * GET /internal/reservations/verify?reservationId=...
   * Returns reservation valid + details for CRE.
   */
  app.get<{ Querystring: { reservationId?: string } }>(
    "/reservations/verify",
    async (request, reply) => {
      const reservationId = request.query.reservationId;
      if (!reservationId || typeof reservationId !== "string") {
        return reply.status(400).send({
          code: "VALIDATION_ERROR",
          message: "Query parameter reservationId is required",
        });
      }

      const op = await CheckoutsRepo.getById(reservationId);
      if (!op) {
        throw new NotFoundError("Reservation not found", { reservationId });
      }

      const now = new Date();
      const valid =
        op.status === "RESERVED" && op.expiresAt > now;

      return reply.status(200).send({
        valid,
        reservationId: op.id,
        status: op.status,
        userId: op.userId,
        tokenId: op.tokenId,
        tokenAddress: op.token.tokenAddress,
        amount: op.amount.toString(),
        expiresAt: op.expiresAt.toISOString(),
      });
    },
  );

  /**
   * GET /internal/token/info?tokenAddress=...
   * Optional: token info for CRE.
   */
  app.get<{ Querystring: { tokenAddress?: string } }>("/token/info", async (request, reply) => {
    const tokenAddress = request.query.tokenAddress;
    if (!tokenAddress || typeof tokenAddress !== "string") {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Query parameter tokenAddress is required",
      });
    }

    const token = await TokensRepo.getByAddress(tokenAddress);
    if (!token) {
      throw new NotFoundError("Token not found", { tokenAddress });
    }

    return reply.status(200).send({
      id: token.id,
      tokenAddress: token.tokenAddress,
      distributorAddress: token.distributorAddress,
      name: token.name,
      symbol: token.symbol,
      decimals: token.decimals,
      totalSupply: token.totalSupply.toString(),
      mintedSupply: token.mintedSupply.toString(),
      saleStatus: token.saleStatus,
    });
  });

  /**
   * POST /internal/tokens
   * Register new RwaToken (idempotent by tokenAddress). Called by CRE after deploy.
   */
  app.post<{ Body: unknown }>("/tokens", async (request, reply) => {
    const parsed = InternalTokensBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Invalid body",
        details: parsed.error.flatten(),
      });
    }

    const token = await registerToken(parsed.data);
    return reply.status(200).send({
      id: token.id,
      tokenAddress: token.tokenAddress,
      distributorAddress: token.distributorAddress,
      name: token.name,
      symbol: token.symbol,
      decimals: token.decimals,
      totalSupply: token.totalSupply.toString(),
      saleStatus: token.saleStatus,
    });
  });
}
