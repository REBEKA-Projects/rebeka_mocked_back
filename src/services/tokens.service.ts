import type { RwaToken } from "@prisma/client";
import { TokensRepo } from "../db/repos/tokens.repo";

export type RegisterTokenParams = {
  tokenAddress: string;
  distributorAddress?: string | null;
  name: string;
  symbol: string;
  totalSupply: bigint | string | number;
  decimals?: number;
};

/**
 * Register a new RwaToken (idempotent by tokenAddress).
 * Used by POST /internal/tokens when CRE deploys a new token/terrain.
 */
export async function registerToken(params: RegisterTokenParams): Promise<RwaToken> {
  const existing = await TokensRepo.getByAddress(params.tokenAddress);
  if (existing) return existing;

  const totalSupply =
    typeof params.totalSupply === "bigint"
      ? params.totalSupply
      : BigInt(String(params.totalSupply));

  return TokensRepo.create({
    tokenAddress: params.tokenAddress,
    distributorAddress: params.distributorAddress ?? null,
    name: params.name,
    symbol: params.symbol,
    totalSupply,
    decimals: params.decimals ?? 0,
  });
}
