/**
 * Integration interfaces — KYC, payments, chain, CRE.
 * In Fastify inject concrete instances into services; in Nest wire as providers.
 */

export type KycDecision = {
  reportId: string;
  status: string;
  isApproved: boolean;
  raw: unknown;
};

export interface IKycClient {
  /**
   * Verify KYC result by reportId (or webhook payload mapping).
   * In prod, this should query Truora (or your backend's Truora mirror).
   */
  verifyReport(reportId: string): Promise<KycDecision>;
}

export type CheckoutInit = {
  checkoutUrl?: string;
  clientSecret?: string;
  paymentIntentId?: string;
  sessionId?: string;
  raw: unknown;
};

export interface IPaymentsClient {
  /**
   * Create a Stripe Checkout Session or PaymentIntent.
   * Must include metadata: userId, wallet, tokenAddress, reservationId, amount
   */
  createCheckout(params: {
    userId: string;
    wallet: string;
    tokenAddress: string;
    distributorAddress?: string;
    reservationId: string;
    amount: string; // as string for metadata
    fiatAmountCents: number;
    currency: string;
  }): Promise<CheckoutInit>;

  /**
   * Verify Stripe event signature + parse required fields.
   * Requires rawBody and signature header.
   */
  verifyAndParseWebhook(params: {
    rawBody: Uint8Array; // Buffer in Node extends Uint8Array
    stripeSignature: string;
  }): Promise<{
    eventId: string;
    type: string;
    parsed: {
      paymentIntentId: string;
      status: string;
      amountReceived: number;
      currency: string;
      metadata: Record<string, string>;
    };
    raw: unknown;
  }>;
}

export type ChainWriteResult = {
  mode: "direct" | "cre";
  workflowRunId?: string;
  txHashes?: string[]; // e.g. [checkpoint, mint, checkpoint]
};

export interface ICreClient {
  triggerWorkflow(params: {
    workflowName: "kyc_allowlist" | "stripe_mint" | "docs_registry";
    idempotencyKey: string;
    payload: Record<string, unknown>;
  }): Promise<{ workflowRunId: string }>;

  getRunStatus(params: {
    workflowRunId: string;
  }): Promise<{
    status: "PENDING" | "RUNNING" | "SUCCESS" | "FAILED";
    txHashes?: string[];
    error?: string;
  }>;
}

export interface IChainWriter {
  allowlist(params: { tokenAddress: string; wallet: string }): Promise<{ txHash: string }>;
  checkpoint(params: { distributorAddress: string; wallet: string }): Promise<{ txHash: string }>;
  mint(params: { tokenAddress: string; wallet: string; amount: bigint }): Promise<{ txHash: string }>;
}

export interface IChainReader {
  balanceOf(params: { tokenAddress: string; wallet: string }): Promise<bigint>;
  pending(params: { distributorAddress: string; wallet: string }): Promise<bigint>;
}

export interface IChainOperator {
  allowlistUser(params: {
    userId: string;
    tokenId: string;
    tokenAddress: string;
    wallet: string;
    idempotencyKey: string;
    context?: Record<string, unknown>;
  }): Promise<ChainWriteResult>;

  /**
   * Checkpoint(wallet) → mint(wallet, amount) → checkpoint(wallet).
   * distributorAddress optional: when absent, skip checkpoint calls (token has no distributor).
   */
  mintWithCheckpoint(params: {
    checkoutId: string;
    userId: string;
    tokenId: string;
    tokenAddress: string;
    distributorAddress?: string; // optional: RwaToken.distributorAddress can be null
    wallet: string;
    amount: bigint;
    idempotencyKey: string;
    context?: Record<string, unknown>;
  }): Promise<ChainWriteResult>;
}
