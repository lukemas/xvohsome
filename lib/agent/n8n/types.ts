export type ExecutionStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "unavailable"
  | "pending_approval";

export type N8nHealth = {
  configured: boolean;
  reachable: boolean | null;
  status: "configured" | "unreachable" | "unavailable";
  detail: string;
  baseUrlPresent: boolean;
  webhookSecretPresent: boolean;
  callbackSecretPresent: boolean;
  openaiInN8nOnly: true;
};

export type AutomationWorkflowRow = {
  id: string;
  workflowKey: string;
  displayName: string;
  category: string;
  description: string;
  triggerMode: string;
  n8nWebhookPath: string;
  enabled: boolean;
  requiresApproval: boolean;
  implementationStatus: string;
  allowManualTrigger: boolean;
  triggerableNow: boolean;
};

export type AutomationExecutionRow = {
  id: string;
  workflowKey: string;
  status: ExecutionStatus;
  idempotencyKey: string | null;
  n8nExecutionId: string | null;
  triggerSource: string;
  entityType: string | null;
  entityId: string | null;
  errorMessage: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
