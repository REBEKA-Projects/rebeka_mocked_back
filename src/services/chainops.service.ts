import { getEnv } from "../config/env";
import type { IChainOperator, ChainWriteResult } from "../integrations/interfaces";
import { CreClient } from "../integrations/cre.client";
import { DirectChainWriter } from "../integrations/chain/chain.writer";
import { CreChainOperator } from "./chainops/cre.operator";
import { DirectChainOperator } from "./chainops/direct.operator";

let cachedOperator: IChainOperator | null = null;

function getOperator(): IChainOperator {
  if (cachedOperator) {
    return cachedOperator;
  }
  const { CHAIN_MODE } = getEnv();
  if (CHAIN_MODE === "dual") {
    throw new Error("CHAIN_MODE=dual (DualChainOperator) is not implemented in v1");
  }
  if (CHAIN_MODE === "cre") {
    cachedOperator = new CreChainOperator(new CreClient());
  } else {
    cachedOperator = new DirectChainOperator(new DirectChainWriter());
  }
  return cachedOperator;
}

/**
 * Exposes chain operations (allowlist, mint with checkpoint) to services.
 * Uses CHAIN_MODE to delegate to CreChainOperator or DirectChainOperator.
 * Callers (kyc.service, checkout.service) create/update ChainOperation in DB;
 * this layer only performs the chain/CRE call and returns workflowRunId or txHashes.
 */
export const chainopsService = {
  allowlistUser(params: {
    userId: string;
    tokenId: string;
    tokenAddress: string;
    wallet: string;
    idempotencyKey: string;
    context?: Record<string, unknown>;
  }): Promise<ChainWriteResult> {
    return getOperator().allowlistUser(params);
  },

  mintWithCheckpoint(params: {
    checkoutId: string;
    userId: string;
    tokenId: string;
    tokenAddress: string;
    distributorAddress?: string;
    wallet: string;
    amount: bigint;
    idempotencyKey: string;
    context?: Record<string, unknown>;
  }): Promise<ChainWriteResult> {
    return getOperator().mintWithCheckpoint(params);
  },
};
