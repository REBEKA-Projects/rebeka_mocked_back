import { createPublicClient, http } from "viem";
import type { IChainReader } from "../interfaces";
import { erc20Abi, distributorAbi } from "./contracts";
import { getEnv } from "../../config/env";

const { RPC_URL, CHAIN_ID } = getEnv();

const chainId = Number(CHAIN_ID ?? "421614");

const chain = { 
  id: chainId,
  name: "Arbitrum Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [RPC_URL] },
    public: { http: [RPC_URL] },
  },
};

const publicClient = createPublicClient({
  // @ts-expect-error custom chain
  chain,
  transport: http(RPC_URL),
});

export class DirectChainReader implements IChainReader {
  async balanceOf(params: { tokenAddress: string; wallet: string }): Promise<bigint> {
    const { tokenAddress, wallet } = params;
    const balance = await publicClient.readContract({
      address: tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [wallet as `0x${string}`],
    });
    return BigInt(balance as string);
  }

  async pending(params: { distributorAddress: string; wallet: string }): Promise<bigint> {
    const { distributorAddress, wallet } = params;
    const pending = await publicClient.readContract({
      address: distributorAddress as `0x${string}`,
      abi: distributorAbi,
      functionName: "pending",
      args: [wallet as `0x${string}`],
    });
    return BigInt(pending as string);
  }
}
