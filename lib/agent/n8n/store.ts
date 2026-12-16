import { sql } from "../db";
import { WORKFLOW_CATALOG, getWorkflowDefinition } from "./registry";
import type { AutomationExecutionRow, AutomationWorkflowRow, ExecutionStatus } from "./types";
import { n8nConfigured } from "./client";

function asIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export async function ensureWorkflowRegistry(): Promise<void> {
  for (const item of WORKFLOW_CATALOG) {
    const existing = await sql<{ id: string }>(
      `select id from automation_workflows where workspace_id is null and workflow_key = $1`,
      [item.workflowKey],
    );
    if (existing[0]) {
      await sql(
        `update automation_workflows set
          display_name = $2,
          category = $3,
          description = $4,
          trigger_mode = $5,
          n8n_webhook_path = $6,
          requires_approval = $7,
          updated_at = now()
         where id = $1`,
        [
          existing[0].id,
          item.displayName,
          item.category,
          item.description,
          item.triggerMode,
          item.n8nWebhookPath,
          item.requiresApproval,
        ],
      );
      continue;
    }
    await sql(
      `insert into automation_workflows (
        id, workspace_id, workflow_key, display_name, category, description, trigger_mode,
        n8n_webhook_path, enabled, requires_approval, implementation_status
      ) values ($1, null, $2, $3, $4, $5, $6, $7, false, $8, 'registered')`,
      [
        crypto.randomUUID(),
        item.workflowKey,
        item.displayName,
        item.category,
        item.description,
        item.triggerMode,
        item.n8nWebhookPath,
        item.requiresApproval,
      ],
    );
  }
}

export async function listWorkflows(): Promise<AutomationWorkflowRow[]> {
  await ensureWorkflowRegistry();
  const configured = n8nConfigured();
  const rows = await sql(
    `select * from automation_workflows
     where workspace_id is null
     order by category asc, display_name asc`,
  );
  return rows.map((row) => {
    const workflowKey = String(row.workflow_key);
    const def = getWorkflowDefinition(workflowKey);
    const implementationStatus = String(row.implementation_status);
    const allowManualTrigger = Boolean(def?.allowManualTriggerInIncrementA);
    const enabled = Boolean(row.enabled);
    return {
      id: String(row.id),
      workflowKey,
      displayName: String(row.display_name),
      category: String(row.category),
      description: String(row.description ?? ""),
      triggerMode: String(row.trigger_mode),
      n8nWebhookPath: String(row.n8n_webhook_path ?? ""),
      enabled,
      requiresApproval: Boolean(row.requires_approval),
      implementationStatus,
      allowManualTrigger,
      triggerableNow: configured && allowManualTrigger && implementationStatus !== "pending",
    };
  });
}

export async function getWorkflowByKey(workflowKey: string) {
  await ensureWorkflowRegistry();
  const rows = await sql(
    `select * from automation_workflows where workspace_id is null and workflow_key = $1`,
    [workflowKey],
  );
  return rows[0] ?? null;
}

export async function createExecution(input: {
  workspaceId: string;
  workflowId: string | null;
  workflowKey: string;
  status: ExecutionStatus;
  idempotencyKey?: string | null;
  triggeredByUserId?: string | null;
  triggerSource?: string;
  entityType?: string | null;
  entityId?: string | null;
  payload?: Record<string, unknown>;
  errorMessage?: string;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into automation_executions (
      id, workspace_id, workflow_id, workflow_key, status, idempotency_key,
      triggered_by_user_id, trigger_source, entity_type, entity_id, input, error_message, started_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13)`,
    [
      id,
      input.workspaceId,
      input.workflowId,
      input.workflowKey,
      input.status,
      input.idempotencyKey ?? null,
      input.triggeredByUserId ?? null,
      input.triggerSource ?? "ui",
      input.entityType ?? null,
      input.entityId ?? null,
      JSON.stringify(input.payload ?? {}),
      input.errorMessage ?? "",
      input.status === "running" || input.status === "queued" ? new Date().toISOString() : null,
    ],
  );
  return id;
}

export async function findExecutionByIdempotency(workspaceId: string, idempotencyKey: string) {
  const rows = await sql(
    `select * from automation_executions where workspace_id = $1 and idempotency_key = $2`,
    [workspaceId, idempotencyKey],
  );
  return rows[0] ?? null;
}

export async function updateExecution(
  executionId: string,
  patch: {
    status?: ExecutionStatus;
    n8nExecutionId?: string | null;
    output?: Record<string, unknown>;
    errorMessage?: string;
    finished?: boolean;
  },
): Promise<void> {
  const nextStatus = patch.status ?? null;
  const shouldStart = nextStatus === "running" || nextStatus === "queued";
  await sql(
    `update automation_executions set
      status = coalesce($2, status),
      n8n_execution_id = coalesce($3, n8n_execution_id),
      output = case when $4::text is null then output else $4::jsonb end,
      error_message = coalesce($5, error_message),
      finished_at = case when $6 then now() else finished_at end,
      started_at = case when started_at is null and $7 then coalesce(started_at, now()) else started_at end,
      updated_at = now()
     where id = $1`,
    [
      executionId,
      nextStatus,
      patch.n8nExecutionId ?? null,
      patch.output ? JSON.stringify(patch.output) : null,
      patch.errorMessage ?? null,
      Boolean(patch.finished),
      shouldStart,
    ],
  );
}

export async function recordWorkflowError(input: {
  workspaceId: string;
  executionId: string;
  workflowKey: string;
  nodeName?: string;
  errorCode?: string;
  detail?: Record<string, unknown>;
  retryable?: boolean;
}): Promise<void> {
  await sql(
    `insert into workflow_errors (
      id, workspace_id, execution_id, workflow_key, node_name, error_code, detail, retryable
    ) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
    [
      crypto.randomUUID(),
      input.workspaceId,
      input.executionId,
      input.workflowKey,
      input.nodeName ?? "",
      input.errorCode ?? "",
      JSON.stringify(input.detail ?? {}),
      Boolean(input.retryable),
    ],
  );
}

function mapExecution(row: Record<string, unknown>): AutomationExecutionRow {
  return {
    id: String(row.id),
    workflowKey: String(row.workflow_key),
    status: String(row.status) as ExecutionStatus,
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : null,
    n8nExecutionId: row.n8n_execution_id ? String(row.n8n_execution_id) : null,
    triggerSource: String(row.trigger_source ?? "ui"),
    entityType: row.entity_type ? String(row.entity_type) : null,
    entityId: row.entity_id ? String(row.entity_id) : null,
    errorMessage: String(row.error_message ?? ""),
    input: asObject(row.input),
    output: asObject(row.output),
    startedAt: asIso(row.started_at),
    finishedAt: asIso(row.finished_at),
    createdAt: asIso(row.created_at) || "",
    updatedAt: asIso(row.updated_at) || "",
  };
}

export async function listExecutions(workspaceId: string, limit = 40): Promise<AutomationExecutionRow[]> {
  const rows = await sql(
    `select * from automation_executions
     where workspace_id = $1
     order by created_at desc
     limit $2`,
    [workspaceId, limit],
  );
  return rows.map(mapExecution);
}

export async function getExecution(workspaceId: string, executionId: string): Promise<AutomationExecutionRow | null> {
  const rows = await sql(
    `select * from automation_executions where workspace_id = $1 and id = $2`,
    [workspaceId, executionId],
  );
  return rows[0] ? mapExecution(rows[0]) : null;
}

export async function getExecutionById(executionId: string) {
  const rows = await sql(`select * from automation_executions where id = $1`, [executionId]);
  return rows[0] ?? null;
}

export async function countPendingApprovals(workspaceId: string): Promise<number> {
  const rows = await sql<{ count: string }>(
    `select count(*)::text as count from approval_requests where workspace_id = $1 and status = 'pending'`,
    [workspaceId],
  );
  return Number(rows[0]?.count ?? 0);
}
