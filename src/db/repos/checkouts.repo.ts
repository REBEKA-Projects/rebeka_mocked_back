import { prisma } from "../prisma";
import type { CheckoutOperation, CheckoutStatus } from "@prisma/client";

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

  static async getById(id: string): Promise<CheckoutOperation | null> {
    return prisma.checkoutOperation.findUnique({
      where: { id },
      include: {
        user: true,
        token: true,
        chainOperation: true,
      },
    });
  }

  static async listByUser(userId: string, limit = 50): Promise<CheckoutOperation[]> {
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
}

