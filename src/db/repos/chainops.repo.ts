import { prisma } from "../prisma";
import type { ChainOperation, ChainOpStatus, ChainOpType } from "@prisma/client";

export class ChainOpsRepo {
  static async create(params: {
    type: ChainOpType;
    idempotencyKey: string;
    userId?: string | null;
    tokenId?: string | null;
    checkoutId?: string | null;
    requestPayload?: unknown;
  }): Promise<ChainOperation> {
    const { type, idempotencyKey, userId, tokenId, checkoutId, requestPayload } = params;
    return prisma.chainOperation.create({
      data: {
        type,
        idempotencyKey,
        userId: userId ?? null,
        tokenId: tokenId ?? null,
        checkoutId: checkoutId ?? null,
        requestPayload: requestPayload as any,
      },
    });
  }

  static async getById(id: string): Promise<ChainOperation | null> {
    return prisma.chainOperation.findUnique({ where: { id } });
  }

  static async getByIdempotencyKey(idempotencyKey: string): Promise<ChainOperation | null> {
    return prisma.chainOperation.findUnique({ where: { idempotencyKey } });
  }

  static async updateStatusAndResult(params: {
    id: string;
    status: ChainOpStatus;
    workflowRunId?: string | null;
    txHash?: string | null;
    blockNumber?: bigint | null;
    errorMessage?: string | null;
  }): Promise<ChainOperation> {
    const { id, status, workflowRunId, txHash, blockNumber, errorMessage } = params;
    return prisma.chainOperation.update({
      where: { id },
      data: {
        status,
        workflowRunId: workflowRunId ?? undefined,
        txHash: txHash ?? undefined,
        blockNumber: blockNumber ?? undefined,
        errorMessage: errorMessage ?? undefined,
      },
    });
  }
}

