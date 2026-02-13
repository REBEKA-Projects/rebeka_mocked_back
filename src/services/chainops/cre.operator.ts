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
      workflowName: "kyc_allowlist",
      idempotencyKey,
      payload: {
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
      workflowName: "stripe_mint",
      idempotencyKey,
      payload: {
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
