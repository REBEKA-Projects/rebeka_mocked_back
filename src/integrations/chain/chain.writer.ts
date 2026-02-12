import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { IChainWriter } from "../interfaces";

const rpcUrl = process.env.RPC_URL;
const privateKey = process.env.WALLET_PRIVATE_KEY;

if (!rpcUrl) {
  throw new Error("RPC_URL is not set");
}

if (!privateKey) {
  throw new Error("WALLET_PRIVATE_KEY is not set");
}

// Chain ID optional; defaults to 1 until configured
const chainId = Number(process.env.CHAIN_ID ?? "1");

const chain = { id: chainId };

const account = privateKeyToAccount(privateKey as `0x${string}`);

const publicClient = createPublicClient({
  // @ts-expect-error placeholder chain
  chain,
  transport: http(rpcUrl),
});

const walletClient = createWalletClient({
  // @ts-expect-error placeholder chain
  chain,
  transport: http(rpcUrl),
  account,
});

export class DirectChainWriter implements IChainWriter {
  async allowlist(params: { tokenAddress: string; wallet: string }): Promise<{ txHash: string }> {
    // TODO: implement real contract call once ABI is known.
    // For now, this is a stub that should be replaced.
    throw new Error("allowlist not implemented yet (ABI/contract not wired)");
  }

  async checkpoint(params: {
    distributorAddress: string;
    wallet: string;
  }): Promise<{ txHash: string }> {
    // TODO: implement real contract call once ABI is known.
    throw new Error("checkpoint not implemented yet (ABI/contract not wired)");
  }

  async mint(params: {
    tokenAddress: string;
    wallet: string;
    amount: bigint;
  }): Promise<{ txHash: string }> {
    // TODO: implement real contract call once ABI is known.
    throw new Error("mint not implemented yet (ABI/contract not wired)");
  }
}

