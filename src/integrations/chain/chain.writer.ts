import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { IChainWriter } from "../interfaces";
import { erc20Abi, distributorAbi } from "./contracts";
import { getEnv } from "../../config/env";

const { RPC_URL, WALLET_PRIVATE_KEY, CHAIN_ID } = getEnv();

const chainId = Number(CHAIN_ID ?? "421614"); // Default to Arbitrum Sepolia if not set

const chain = { 
  id: chainId,
  name: "Arbitrum Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [RPC_URL] },
    public: { http: [RPC_URL] },
  },
};

const account = privateKeyToAccount(WALLET_PRIVATE_KEY as `0x${string}`);

const publicClient = createPublicClient({
  // @ts-expect-error custom chain
  chain,
  transport: http(RPC_URL),
});

const walletClient = createWalletClient({
  // @ts-expect-error custom chain
  chain,
  transport: http(RPC_URL),
  account,
});

export class DirectChainWriter implements IChainWriter {
  async allowlist(params: { tokenAddress: string; wallet: string }): Promise<{ txHash: string }> {
    const { tokenAddress, wallet } = params;
    const { request } = await publicClient.simulateContract({
      address: tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "allowUser",
      args: [wallet as `0x${string}`],
      account,
    });
    const txHash = await walletClient.writeContract(request);
    return { txHash };
  }

  async checkpoint(params: {
    distributorAddress: string;
    wallet: string;
  }): Promise<{ txHash: string }> {
    const { distributorAddress, wallet } = params;
    const { request } = await publicClient.simulateContract({
      address: distributorAddress as `0x${string}`,
      abi: distributorAbi,
      functionName: "checkpoint",
      args: [wallet as `0x${string}`],
      account,
    });
    const txHash = await walletClient.writeContract(request);
    return { txHash };
  }

  async mint(params: {
    tokenAddress: string;
    wallet: string;
    amount: bigint;
  }): Promise<{ txHash: string }> {
    const { tokenAddress, wallet, amount } = params;
    const { request } = await publicClient.simulateContract({
      address: tokenAddress as `0x${string}`,
      abi: erc20Abi,
      functionName: "mint",
      args: [wallet as `0x${string}`, amount],
      account,
    });
    const txHash = await walletClient.writeContract(request);
    return { txHash };
  }
}
