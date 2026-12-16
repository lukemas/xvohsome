import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured, triggerN8nWebhook } from "@/lib/agent/n8n/client";
import { getWorkflowDefinition } from "@/lib/agent/n8n/registry";
import {
  createExecution,
  getWorkflowByKey,
  recordWorkflowError,
  updateExecution,
} from "@/lib/agent/n8n/store";
import { buildPhase2TriggerContext } from "@/lib/agent/phase2-trigger";
import { listAnalyticsSnapshots, listPublications } from "@/lib/agent/phase4";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const [snapshots, publications] = await Promise.all([
      listAnalyticsSnapshots(session.workspaceId),
      listPublications(session.workspaceId, 20),
    ]);
    return NextResponse.json({
      snapshots,
      publications,
      note: "Only real collected metrics are shown. Empty means nothing has been collected yet.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load analytics.";
    return jsonError(message, 500);
  }
}

export async function POST() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const workflowKey = "collect_social_analytics";
    const def = getWorkflowDefinition(workflowKey);
    if (!def?.manualTriggerEnabled) return jsonError("Analytics collection workflow not triggerable.", 409);
    if (!n8nConfigured()) {
      return NextResponse.json(
        {
          error: "n8n is not configured. No analytics were invented.",
          n8n: getN8nHealthSnapshot(null),
        },
        { status: 503 },
      );
    }
    const workflow = await getWorkflowByKey(workflowKey);
    if (!workflow) return jsonError("Workflow registry missing.", 500);
    const context = await buildPhase2TriggerContext({
      workspaceId: session.workspaceId,
      workflowKey,
      payload: { source: "analytics_page" },
    });
    const executionId = await createExecution({
      workspaceId: session.workspaceId,
      workflowId: String(workflow.id),
      workflowKey,
      status: "queued",
      triggeredByUserId: session.user.id,
      payload: context.input,
    });
    const appBase = process.env.APP_BASE_URL?.trim()?.replace(/\/$/, "") || "";
    const callbackUrl = appBase ? `${appBase}/api/agent/automation/callbacks` : "";
    const result = await triggerN8nWebhook({
      webhookPath: String(workflow.n8n_webhook_path || def.n8nWebhookPath),
      payload: {
        executionId,
        workspaceId: session.workspaceId,
        workflowKey,
        callbackUrl,
        input: context.input,
      },
    });
    if (!result.ok) {
      await updateExecution(executionId, {
        status: result.unavailable ? "unavailable" : "failed",
        errorMessage: result.error,
        finished: true,
      });
      await recordWorkflowError({
        workspaceId: session.workspaceId,
        executionId,
        workflowKey,
        nodeName: "nextjs.analytics",
        errorCode: result.unavailable ? "n8n_unavailable" : "n8n_http_error",
        detail: { message: result.error },
        retryable: Boolean(result.unavailable),
      });
      return NextResponse.json(
        { error: result.error, execution: { id: executionId } },
        { status: result.unavailable ? 503 : 502 },
      );
    }
    await updateExecution(executionId, { status: "running", n8nExecutionId: result.n8nExecutionId });
    return NextResponse.json({
      execution: { id: executionId, status: "running", workflowKey },
      note: "Collection started. Snapshots appear only after n8n returns real metrics.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start analytics collection.";
    return jsonError(message, 500);
  }
}
