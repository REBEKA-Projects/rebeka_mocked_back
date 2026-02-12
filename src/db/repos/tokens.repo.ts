import { prisma } from "../prisma";
import type { RwaToken } from "@prisma/client";

export class TokensRepo {
  static async getById(id: string): Promise<RwaToken | null> {
    return prisma.rwaToken.findUnique({ where: { id } });
  }

  static async getByAddress(tokenAddress: string): Promise<RwaToken | null> {
    return prisma.rwaToken.findUnique({ where: { tokenAddress } });
  }

  static async listActive(): Promise<RwaToken[]> {
    return prisma.rwaToken.findMany({
      where: { saleStatus: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
  }

  static async create(data: {
    tokenAddress: string;
    distributorAddress?: string | null;
    name: string;
    symbol: string;
    decimals?: number;
    totalSupply: bigint;
  }): Promise<RwaToken> {
    return prisma.rwaToken.create({
      data: {
        tokenAddress: data.tokenAddress,
        distributorAddress: data.distributorAddress ?? null,
        name: data.name,
        symbol: data.symbol,
        decimals: data.decimals ?? 0,
        totalSupply: data.totalSupply,
      },
    });
  }
}

