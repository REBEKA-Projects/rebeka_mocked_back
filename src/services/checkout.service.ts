import { prisma } from "../db/prisma";
import { UsersRepo } from "../db/repos/users.repo";
import { TokensRepo } from "../db/repos/tokens.repo";
import { CheckoutsRepo } from "../db/repos/checkouts.repo";
import { ChainOpsRepo } from "../db/repos/chainops.repo";
import { chainopsService } from "./chainops.service";
import { getEnv } from "../config/env";
import { NotFoundError, ValidationError, ForbiddenError } from "../domain/errors";
import { StripePaymentsClient } from "../integrations/stripe.client";
import { MockStripePaymentsClient } from "../integrations/stripe.client.mock";
import type { ChainOpStatus } from "@prisma/client";

function getPaymentsClient() {
  const { MODE } = getEnv();
  return MODE === "dev" ? new MockStripePaymentsClient() : new StripePaymentsClient();
}

const RESERVATION_TTL_MINUTES = 15;

/**
 * Ensure user is allowlisted for the given token (on demand).
 * Idempotent by allowlist:${userId}:${tokenId}. See DECISIONES.md.
 */
async function ensureAllowlistForUserToken(
  userId: string,
  token: { id: string; tokenAddress: string; distributorAddress: string | null },
  wallet: string,
): Promise<void> {
  const idempotencyKey = `allowlist:${userId}:${token.id}`;
  const existing = await ChainOpsRepo.getByIdempotencyKey(idempotencyKey);
  if (existing && (existing.status === "SENT" || existing.status === "CONFIRMED")) {
    return;
  }

  const chainOp = await ChainOpsRepo.create({
    type: "ALLOWLIST",
    idempotencyKey,
    userId,
    tokenId: token.id,
  });

  const result = await chainopsService.allowlistUser({
    userId,
    tokenId: token.id,
    tokenAddress: token.tokenAddress,
    wallet,
    idempotencyKey,
    context: {},
  });

  await ChainOpsRepo.updateStatusAndResult({
    id: chainOp.id,
    status: "SENT" as ChainOpStatus,
    workflowRunId: result.workflowRunId ?? undefined,
    txHash: result.txHashes?.[0] ?? undefined,
  });
}

/**
 * Create checkout: validate KYC + token, ensure allowlist, reserve supply, create Stripe PaymentIntent.
 */
export async function createCheckout(params: {
  userId: string;
  tokenAddress: string;
  amount: bigint;
}): Promise<{
  operationId: string;
  status: string;
  stripe: { checkoutUrl?: string; clientSecret?: string; paymentIntentId?: string };
}> {
  const { userId, tokenAddress, amount } = params;

  const user = await UsersRepo.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found", { userId });
  }
  if (user.kycStatus !== "APPROVED") {
    throw new ForbiddenError("KYC must be approved to checkout", { userId });
  }

  const token = await TokensRepo.getByAddress(tokenAddress);
  if (!token) {
    throw new NotFoundError("Token not found", { tokenAddress });
  }
  if (token.saleStatus !== "ACTIVE") {
    throw new ValidationError("Token is not available for sale", { tokenAddress });
  }

  await ensureAllowlistForUserToken(userId, token, user.wallet);

  const expiresAt = new Date(Date.now() + RESERVATION_TTL_MINUTES * 60 * 1000);
  const currency = getEnv().DEFAULT_CHECKOUT_CURRENCY;

  // Placeholder pricing: 1 token unit = 1 USD. Replace with PricingService when stages exist.
  const fiatAmountCents = Number(amount) * 100;

  const operation = await prisma.$transaction(
    async (tx) => {
      const tokenRow = await tx.rwaToken.findUnique({
        where: { id: token.id },
      });
      if (!tokenRow) throw new NotFoundError("Token not found", { tokenId: token.id });

      const reserved = await tx.checkoutOperation.aggregate({
        where: {
          tokenId: token.id,
          status: { in: ["RESERVED", "PAID", "MINTING"] },
          expiresAt: { gt: new Date() },
        },
        _sum: { amount: true },
      });
      const reservedAmount = reserved._sum.amount ?? 0n;
      const available = tokenRow.totalSupply - tokenRow.mintedSupply - reservedAmount;
      if (available < amount) {
        throw new ValidationError("Insufficient token supply", {
          available: available.toString(),
          requested: amount.toString(),
        });
      }

      return tx.checkoutOperation.create({
        data: {
          userId,
          tokenId: token.id,
          amount,
          expiresAt,
          status: "RESERVED",
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  const stripeResult = await getPaymentsClient().createCheckout({
    userId,
    wallet: user.wallet,
    tokenAddress,
    distributorAddress: token.distributorAddress ?? undefined,
    reservationId: operation.id,
    amount: amount.toString(),
    fiatAmountCents,
    currency,
  });

  await CheckoutsRepo.updateStripeFields({
    id: operation.id,
    stripePaymentIntentId: stripeResult.paymentIntentId,
    stripeSessionId: stripeResult.sessionId,
  });

  return {
    operationId: operation.id,
    status: operation.status,
    stripe: {
      checkoutUrl: stripeResult.checkoutUrl,
      clientSecret: stripeResult.clientSecret,
      paymentIntentId: stripeResult.paymentIntentId,
    },
  };
}

/**
 * Handle Stripe payment_intent.succeeded: idempotent by paymentIntentId, mark PAID, create MINT ChainOperation, trigger mintWithCheckpoint.
 */
export async function handleStripeSucceeded(parsed: {
  eventId: string;
  type: string;
  parsed: {
    paymentIntentId: string;
    status: string;
    amountReceived: number;
    currency: string;
    metadata: Record<string, string>;
  };
  raw: unknown;
}): Promise<void> {
  const { paymentIntentId, status, metadata } = parsed.parsed;
  if (status !== "succeeded") return;

  const reservationId = metadata.reservationId;
  const userId = metadata.userId;
  const wallet = metadata.wallet;
  const tokenAddress = metadata.tokenAddress;
  const amount = BigInt(metadata.amount ?? "0");

  const existingByPi = await CheckoutsRepo.getByPaymentIntentId(paymentIntentId);
  if (existingByPi) return; // idempotent

  const op = await CheckoutsRepo.getById(reservationId);
  if (!op) return;
  if (op.status !== "RESERVED" && op.status !== "PAID") return;
  if (op.userId !== userId || op.user.wallet !== wallet || op.token.tokenAddress !== tokenAddress) {
    return; // consistency check failed
  }

  try {
    await prisma.checkoutOperation.update({
      where: { id: op.id },
      data: {
        stripePaymentIntentId: paymentIntentId,
        stripePayloadJson: parsed.raw as object,
        status: "PAID",
      },
    });
  } catch (e: unknown) {
    // Unique constraint on stripePaymentIntentId → duplicate webhook
    const prismaError = e as { code?: string };
    if (prismaError.code === "P2002") return;
    throw e;
  }

  const chainOp = await ChainOpsRepo.create({
    type: "MINT",
    idempotencyKey: `stripe:${paymentIntentId}`,
    checkoutId: op.id,
    userId: op.userId,
    tokenId: op.tokenId,
  });

  const result = await chainopsService.mintWithCheckpoint({
    checkoutId: op.id,
    userId: op.userId,
    tokenId: op.tokenId,
    tokenAddress: op.token.tokenAddress,
    distributorAddress: op.token.distributorAddress ?? undefined,
    wallet: op.user.wallet,
    amount,
    idempotencyKey: chainOp.idempotencyKey,
    context: { paymentIntentId, reservationId: op.id },
  });

  await ChainOpsRepo.updateStatusAndResult({
    id: chainOp.id,
    status: "SENT" as ChainOpStatus,
    workflowRunId: result.workflowRunId ?? undefined,
    txHash: result.txHashes?.[0] ?? undefined,
  });

  await CheckoutsRepo.updateStatusAndMint({
    id: op.id,
    status: "MINTING",
    mintTxHash: result.txHashes?.[0],
  });
}
