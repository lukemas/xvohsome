import { NextResponse } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured, triggerN8nWebhook } from "@/lib/agent/n8n/client";
import { getWorkflowDefinition } from "@/lib/agent/n8n/registry";
import {
  createExecution,
  findExecutionByIdempotency,
  getWorkflowByKey,
  recordWorkflowError,
  updateExecution,
} from "@/lib/agent/n8n/store";
import { zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

const triggerSchema = z.object({
  workflowKey: z.string().trim().min(1).max(120),
  idempotencyKey: z.string().trim().min(1).max(200).optional(),
  entityType: z.string().trim().max(80).optional(),
  entityId: z.string().uuid().optional(),
  input: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;

  try {
    const parsed = triggerSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));

    const def = getWorkflowDefinition(parsed.data.workflowKey);
    if (!def) return jsonError("Unknown workflow.", 404);
    if (!def.allowManualTriggerInIncrementA) {
      return jsonError(
        "This workflow is registered but not implemented yet. Domain automation lands with later increments; no fake success is returned.",
        409,
      );
    }

    const workflow = await getWorkflowByKey(parsed.data.workflowKey);
    if (!workflow) return jsonError("Workflow registry entry missing.", 500);

    const idempotencyKey =
      parsed.data.idempotencyKey ||
      `ui:${parsed.data.workflowKey}:${session.user.id}:${new Date().toISOString().slice(0, 13)}`;

    const existing = await findExecutionByIdempotency(session.workspaceId, idempotencyKey);
    if (existing) {
      return NextResponse.json({
        reused: true,
        execution: {
          id: String(existing.id),
          status: String(existing.status),
          workflowKey: String(existing.workflow_key),
        },
        n8n: getN8nHealthSnapshot(null),
      });
    }

    if (!n8nConfigured()) {
      const executionId = await createExecution({
        workspaceId: session.workspaceId,
        workflowId: String(workflow.id),
        workflowKey: parsed.data.workflowKey,
        status: "unavailable",
        idempotencyKey,
        triggeredByUserId: session.user.id,
        triggerSource: "ui",
        entityType: parsed.data.entityType,
        entityId: parsed.data.entityId,
        payload: parsed.data.input ?? {},
        errorMessage: "n8n is not configured.",
      });
      await updateExecution(executionId, { finished: true, status: "unavailable" });
      await recordActivity({
        workspaceId: session.workspaceId,
        actorUserId: session.user.id,
        eventType: "automation.unavailable",
        summary: `Workflow ${parsed.data.workflowKey} not started: n8n is not configured.`,
        entityType: "automation_execution",
        entityId: executionId,
      });
      return NextResponse.json(
        {
          execution: { id: executionId, status: "unavailable", workflowKey: parsed.data.workflowKey },
          n8n: getN8nHealthSnapshot(null),
          error: "n8n is not configured yet. App data remains available.",
        },
        { status: 503 },
      );
    }

    const appBase = process.env.APP_BASE_URL?.trim()?.replace(/\/$/, "") || "";
    const callbackUrl = appBase ? `${appBase}/api/agent/automation/callbacks` : "";

    const executionId = await createExecution({
      workspaceId: session.workspaceId,
      workflowId: String(workflow.id),
      workflowKey: parsed.data.workflowKey,
      status: "queued",
      idempotencyKey,
      triggeredByUserId: session.user.id,
      triggerSource: "ui",
      entityType: parsed.data.entityType,
      entityId: parsed.data.entityId,
      payload: parsed.data.input ?? {},
    });

    const result = await triggerN8nWebhook({
      webhookPath: String(workflow.n8n_webhook_path || def.n8nWebhookPath),
      payload: {
        executionId,
        workspaceId: session.workspaceId,
        workflowKey: parsed.data.workflowKey,
        callbackUrl,
        input: parsed.data.input ?? {},
        entityType: parsed.data.entityType ?? null,
        entityId: parsed.data.entityId ?? null,
        triggeredByUserId: session.user.id,
      },
    });

    if (!result.ok) {
      await updateExecution(executionId, {
        status: result.unavailable ? "unavailable" : "failed",
        errorMessage: result.error,
        output: { response: result.body ?? null },
        finished: true,
      });
      await recordWorkflowError({
        workspaceId: session.workspaceId,
        executionId,
        workflowKey: parsed.data.workflowKey,
        nodeName: "nextjs.trigger",
        errorCode: result.unavailable ? "n8n_unavailable" : "n8n_http_error",
        detail: { message: result.error, responseStatus: result.responseStatus ?? null },
        retryable: Boolean(result.unavailable),
      });
      await recordActivity({
        workspaceId: session.workspaceId,
        actorUserId: session.user.id,
        eventType: "automation.failed",
        summary: `Workflow ${parsed.data.workflowKey} failed to start: ${result.error}`,
        entityType: "automation_execution",
        entityId: executionId,
      });
      return NextResponse.json(
        {
          execution: {
            id: executionId,
            status: result.unavailable ? "unavailable" : "failed",
            workflowKey: parsed.data.workflowKey,
          },
          n8n: getN8nHealthSnapshot(result.unavailable ? false : null),
          error: result.error,
        },
        { status: result.unavailable ? 503 : 502 },
      );
    }

    await updateExecution(executionId, {
      status: "running",
      n8nExecutionId: result.n8nExecutionId,
      output: { accepted: result.body ?? null },
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "automation.started",
      summary: `Workflow ${parsed.data.workflowKey} started.`,
      entityType: "automation_execution",
      entityId: executionId,
    });

    return NextResponse.json({
      execution: {
        id: executionId,
        status: "running",
        workflowKey: parsed.data.workflowKey,
        n8nExecutionId: result.n8nExecutionId,
      },
      n8n: getN8nHealthSnapshot(true),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not trigger workflow.";
    return jsonError(message, 500);
  }
}
