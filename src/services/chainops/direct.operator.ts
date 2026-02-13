import type { IChainOperator, ChainWriteResult, IChainWriter } from "../../integrations/interfaces";

/**
 * Chain operator that uses the chain writer directly: allowlist, checkpoint → mint → checkpoint.
 * Returns txHashes so the caller can store them via ChainOpsRepo.updateStatusAndResult.
 */
export class DirectChainOperator implements IChainOperator {
  constructor(private readonly chainWriter: IChainWriter) {}

  async allowlistUser(params: {
    userId: string;
    tokenId: string;
    tokenAddress: string;
    wallet: string;
    idempotencyKey: string;
    context?: Record<string, unknown>;
  }): Promise<ChainWriteResult> {
    const { tokenAddress, wallet } = params;
    const { txHash } = await this.chainWriter.allowlist({ tokenAddress, wallet });
    return { mode: "direct", txHashes: [txHash] };
  }

  async mintWithCheckpoint(params: {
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
    const { tokenAddress, distributorAddress, wallet, amount } = params;
    const txHashes: string[] = [];

    if (distributorAddress) {
      const checkpointBefore = await this.chainWriter.checkpoint({
        distributorAddress,
        wallet,
      });
      txHashes.push(checkpointBefore.txHash);
    }

    const mintResult = await this.chainWriter.mint({
      tokenAddress,
      wallet,
      amount,
    });
    txHashes.push(mintResult.txHash);

    if (distributorAddress) {
      const checkpointAfter = await this.chainWriter.checkpoint({
        distributorAddress,
        wallet,
      });
      txHashes.push(checkpointAfter.txHash);
    }

    return { mode: "direct", txHashes };
  }
}
