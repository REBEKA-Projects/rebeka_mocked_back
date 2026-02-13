import { UsersRepo } from "../db/repos/users.repo";
import {
  CheckoutsRepo,
  type CheckoutWithToken,
} from "../db/repos/checkouts.repo";
import { DirectChainReader } from "../integrations/chain/chain.reader";
import { NotFoundError } from "../domain/errors";
import type { RwaToken } from "@prisma/client";

const chainReader = new DirectChainReader();

export type PortfolioItem = {
  tokenAddress: string;
  symbol: string;
  balance: bigint;
  pending: bigint;
};

export type UserDataResult = {
  user: {
    id: string;
    email: string;
    wallet: string;
    kycStatus: string;
  };
  portfolio: PortfolioItem[];
  operations: CheckoutWithToken[];
};

/**
 * Get user profile, portfolio (balances + pending per token from operations), and checkout operations.
 * Chain reads are stubbed (0n) until ABIs are wired.
 */
export async function getUserData(userId: string): Promise<UserDataResult> {
  const user = await UsersRepo.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found", { userId });
  }

  const operations = await CheckoutsRepo.listByUser(userId, 50);
  const tokenIds = [...new Set(operations.map((o) => o.tokenId))];
  const tokenMap = new Map<string, RwaToken>();
  for (const op of operations) {
    if (op.token && !tokenMap.has(op.token.id)) {
      tokenMap.set(op.token.id, op.token);
    }
  }

  const portfolio: PortfolioItem[] = [];
  for (const token of tokenMap.values()) {
    const balance = await chainReader.balanceOf({
      tokenAddress: token.tokenAddress,
      wallet: user.wallet,
    });
    const pending = token.distributorAddress
      ? await chainReader.pending({
          distributorAddress: token.distributorAddress,
          wallet: user.wallet,
        })
      : 0n;
    portfolio.push({
      tokenAddress: token.tokenAddress,
      symbol: token.symbol,
      balance,
      pending,
    });
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      wallet: user.wallet,
      kycStatus: user.kycStatus,
    },
    portfolio,
    operations,
  };
}
