export type CreWorkflowName = "kyc_allowlist" | "stripe_mint" | "docs_registry";

export type CreTriggerParams = {
  workflowName: CreWorkflowName;
  idempotencyKey: string;
  payload: Record<string, unknown>;
};

export type CreRunStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED";

export type CreRunStatusResponse = {
  status: CreRunStatus;
  txHashes?: string[];
  error?: string;
};

