import { prisma } from "../prisma";
import type { CheckoutOperation, CheckoutStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";

export type CheckoutWithUserAndToken = Prisma.CheckoutOperationGetPayload<{
  include: { user: true; token: true };
}>;

export type CheckoutWithRelations = Prisma.CheckoutOperationGetPayload<{
  include: { user: true; token: true; chainOperation: true };
}>;

export type CheckoutWithToken = Prisma.CheckoutOperationGetPayload<{
  include: { token: true };
}>;

export class CheckoutsRepo {
  static async create(params: {
    userId: string;
    tokenId: string;
    amount: bigint;
    expiresAt: Date;
  }): Promise<CheckoutOperation> {
    const { userId, tokenId, amount, expiresAt } = params;
    return prisma.checkoutOperation.create({
      data: {
        userId,
        tokenId,
        amount,
        expiresAt,
        status: "RESERVED",
      },
    });
  }

  static async getById(id: string): Promise<CheckoutWithRelations | null> {
    return prisma.checkoutOperation.findUnique({
      where: { id },
      include: {
        user: true,
        token: true,
        chainOperation: true,
      },
    });
  }

  static async listByUser(
    userId: string,
    limit = 50,
  ): Promise<CheckoutWithToken[]> {
    return prisma.checkoutOperation.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        token: true,
      },
    });
  }

  static async updateStatus(id: string, status: CheckoutStatus): Promise<CheckoutOperation> {
    return prisma.checkoutOperation.update({
      where: { id },
      data: { status },
    });
  }

  static async updateStripeFields(params: {
    id: string;
    stripePaymentIntentId?: string | null;
    stripeSessionId?: string | null;
    stripePayloadJson?: unknown;
  }): Promise<CheckoutOperation> {
    const { id, stripePaymentIntentId, stripeSessionId, stripePayloadJson } = params;
    return prisma.checkoutOperation.update({
      where: { id },
      data: {
        stripePaymentIntentId: stripePaymentIntentId ?? undefined,
        stripeSessionId: stripeSessionId ?? undefined,
        stripePayloadJson: stripePayloadJson as any, // Json type
      },
    });
  }

  static async getByPaymentIntentId(
    stripePaymentIntentId: string,
  ): Promise<CheckoutWithUserAndToken | null> {
    return prisma.checkoutOperation.findUnique({
      where: { stripePaymentIntentId },
      include: { user: true, token: true },
    });
  }

  /**
   * Sum of amounts for RESERVED/PAID/MINTING checkouts with expiresAt > now.
   * Used to prevent oversell when creating a new reservation.
   */
  static async getReservedAmountForToken(tokenId: string): Promise<bigint> {
    const result = await prisma.checkoutOperation.aggregate({
      where: {
        tokenId,
        status: { in: ["RESERVED", "PAID", "MINTING"] },
        expiresAt: { gt: new Date() },
      },
      _sum: { amount: true },
    });
    return result._sum.amount ?? 0n;
  }

  static async updateStatusAndMint(params: {
    id: string;
    status: CheckoutStatus;
    mintTxHash?: string | null;
  }): Promise<CheckoutOperation> {
    const { id, status, mintTxHash } = params;
    return prisma.checkoutOperation.update({
      where: { id },
      data: {
        status,
        mintTxHash: mintTxHash ?? undefined,
      },
    });
  }
}

