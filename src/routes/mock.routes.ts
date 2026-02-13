import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import { getEnv } from "../config/env";
import { prisma } from "../db/prisma";
import { UsersRepo } from "../db/repos/users.repo";
import { TokensRepo } from "../db/repos/tokens.repo";
import { CheckoutsRepo } from "../db/repos/checkouts.repo";
import { ChainOpsRepo } from "../db/repos/chainops.repo";
import { NotFoundError, ForbiddenError } from "../domain/errors";

const MOCK_TX_HASH_ALLOWLIST = "0xmock-kyc-allowlist";
const MOCK_TX_HASH_MINT = "0xmock-stripe-mint";

/**
 * Only allow in MODE=dev. Returns 403 in prod.
 */
async function requireDevMode(
  request: import("fastify").FastifyRequest,
  reply: import("fastify").FastifyReply,
): Promise<void> {
  const { MODE } = getEnv();
  if (MODE !== "dev") {
    throw new ForbiddenError("Mock endpoints are disabled in production", {
      hint: "Set MODE=dev to use /mock/*",
    });
  }
}

export async function mockRoutes(
  app: FastifyInstance,
  _opts: FastifyPluginOptions,
): Promise<void> {
  app.addHook("preHandler", requireDevMode);

  /**
   * POST /mock/kyc-approve
   * Body: { userId, tokenId? }
   * Simulates KYC approved: sets User.kycStatus = APPROVED.
   * If tokenId provided, creates ChainOperation ALLOWLIST (CONFIRMED) with mock txHash for that token.
   */
  app.post<{
    Body: { userId?: string; tokenId?: string };
  }>("/kyc-approve", async (request, reply) => {
    const body = request.body ?? {};
    const userId = body.userId;
    if (!userId || typeof userId !== "string") {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Body must include userId (string)",
      });
    }

    const user = await UsersRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found", { userId });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { kycStatus: "APPROVED" },
    });

    const tokenId = body.tokenId;
    if (tokenId && typeof tokenId === "string") {
      const token = await TokensRepo.getById(tokenId);
      if (!token) {
        return reply.status(400).send({
          code: "VALIDATION_ERROR",
          message: "Token not found",
          details: { tokenId },
        });
      }
      const idempotencyKey = `allowlist:${userId}:${tokenId}`;
      const existing = await ChainOpsRepo.getByIdempotencyKey(idempotencyKey);
      if (!existing) {
        const chainOp = await ChainOpsRepo.create({
          type: "ALLOWLIST",
          idempotencyKey,
          userId,
          tokenId,
        });
        await ChainOpsRepo.updateStatusAndResult({
          id: chainOp.id,
          status: "CONFIRMED",
          txHash: MOCK_TX_HASH_ALLOWLIST,
        });
      }
    }

    return reply.status(200).send({
      ok: true,
      message: "KYC approved (mock)",
      userId,
      ...(tokenId && { allowlistTxHash: MOCK_TX_HASH_ALLOWLIST }),
    });
  });

  /**
   * POST /mock/stripe-succeed
   * Body: { operationId }
   * Simulates payment success + mint: marks checkout PAID, creates MINT ChainOperation with mock txHash, sets checkout MINTED.
   */
  app.post<{
    Body: { operationId?: string };
  }>("/stripe-succeed", async (request, reply) => {
    const body = request.body ?? {};
    const operationId = body.operationId;
    if (!operationId || typeof operationId !== "string") {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Body must include operationId (string)",
      });
    }

    const op = await CheckoutsRepo.getById(operationId);
    if (!op) {
      throw new NotFoundError("Checkout operation not found", { operationId });
    }
    if (op.status !== "RESERVED") {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Operation is not in RESERVED status",
        details: { status: op.status },
      });
    }

    const mockPaymentIntentId = `mock_pi_${operationId}`;

    await CheckoutsRepo.updateStripeFields({
      id: operationId,
      stripePaymentIntentId: mockPaymentIntentId,
    });
    await CheckoutsRepo.updateStatus(operationId, "PAID");

    const chainOp = await ChainOpsRepo.create({
      type: "MINT",
      idempotencyKey: `stripe:${mockPaymentIntentId}`,
      checkoutId: op.id,
      userId: op.userId,
      tokenId: op.tokenId,
    });
    await ChainOpsRepo.updateStatusAndResult({
      id: chainOp.id,
      status: "CONFIRMED",
      txHash: MOCK_TX_HASH_MINT,
    });

    await CheckoutsRepo.updateStatusAndMint({
      id: operationId,
      status: "MINTED",
      mintTxHash: MOCK_TX_HASH_MINT,
    });

    return reply.status(200).send({
      ok: true,
      message: "Payment and mint simulated (mock)",
      operationId,
      mintTxHash: MOCK_TX_HASH_MINT,
    });
  });
}
