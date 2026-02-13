import type { IChainReader } from "../interfaces";

/**
 * Chain reader for balanceOf and pending (distributor).
 * Stub implementation: returns 0n until ABIs/contracts are wired.
 */
export class DirectChainReader implements IChainReader {
  async balanceOf(_params: {
    tokenAddress: string;
    wallet: string;
  }): Promise<bigint> {
    // TODO: implement real contract read once ABI is known
    return 0n;
  }

  async pending(_params: {
    distributorAddress: string;
    wallet: string;
  }): Promise<bigint> {
    // TODO: implement real contract read once distributor ABI is known
    return 0n;
  }
}
