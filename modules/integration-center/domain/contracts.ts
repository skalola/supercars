export const INTEGRATION_CONTRACT_VERSION = "1.0.0" as const;
export const MAX_BATCH_ITEMS = 10;
export const MAX_BATCH_DURATION_MS = 8_000;
export const INTEGRATION_WORKFLOWS = ["VEHICLE_RESOLUTION_BATCH"] as const;
export type IntegrationWorkflow = typeof INTEGRATION_WORKFLOWS[number];

export type IntegrationAdapterState = {
  id: string;
  organizationId: string;
  environment: "test" | "live";
  workflow: IntegrationWorkflow;
  status: "DRAFT" | "VALIDATED" | "PAUSED";
  validatedAt: Date | null;
  webhookUrl: string | null;
  webhookSigningKeyId: string | null;
};

export type BatchItemResult<Output> = {
  index: number;
  status: "SUCCEEDED" | "FAILED";
  output?: Output;
  errorCode?: string;
};

export type BatchCheckpoint = {
  nextIndex: number;
  processedCount: number;
  succeededCount: number;
  failedCount: number;
  complete: boolean;
};
