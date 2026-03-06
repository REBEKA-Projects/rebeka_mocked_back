import type { IChainOperator, ChainWriteResult } from "../../integrations/interfaces";
import type { ICreClient } from "../../integrations/interfaces";

/**
 * Chain operator that delegates to CRE workflows (kyc_allowlist, stripe_mint).
 * Returns workflowRunId so the caller (e.g. kyc.service, checkout.service) can
 * store it via ChainOpsRepo.updateStatusAndResult.
 */
export class CreChainOperator implements IChainOperator {
  constructor(private readonly creClient: ICreClient) {}

  async allowlistUser(params: {
    userId: string;
    tokenId: string;
    tokenAddress: string;
    wallet: string;
    idempotencyKey: string;
    context?: Record<string, unknown>;
  }): Promise<ChainWriteResult> {
    const { userId, tokenAddress, wallet, idempotencyKey, context } = params;
    const { workflowRunId } = await this.creClient.triggerWorkflow({
      workflowName: "rebeka-onchain-staging", // Updated to match workflow registry name
      idempotencyKey,
      payload: {
        workflowName: "kyc_allowlist", // The internal handler trigger
        reportId: context?.reportId,
        userId,
        wallet,
        tokenAddress,
      },
    });
    return { mode: "cre", workflowRunId };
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
    const {
      checkoutId,
      userId,
      tokenAddress,
      distributorAddress,
      wallet,
      amount,
      idempotencyKey,
      context,
    } = params;
    const { workflowRunId } = await this.creClient.triggerWorkflow({
      workflowName: "rebeka-onchain-staging", // Updated to match workflow registry name
      idempotencyKey,
      payload: {
        workflowName: "stripe_mint", // The internal handler trigger
        paymentIntentId: context?.paymentIntentId,
        reservationId: context?.reservationId ?? checkoutId,
        userId,
        wallet,
        tokenAddress,
        distributorAddress: distributorAddress ?? undefined,
        amount: amount.toString(),
      },
    });
    return { mode: "cre", workflowRunId };
  }
}
