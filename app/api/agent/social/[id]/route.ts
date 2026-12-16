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
import { deleteSocialAccount, getSocialAccount, upsertSocialAccount } from "@/lib/agent/phase4";
import { buildPhase2TriggerContext } from "@/lib/agent/phase2-trigger";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getSocialAccount(session.workspaceId, id);
    if (!existing) return jsonError("Social account not found.", 404);
    await deleteSocialAccount(session.workspaceId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete social account.";
    return jsonError(message, 500);
  }
}

/** Start n8n connect/sync for this account. Does not invent a connected state. */
export async function POST(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getSocialAccount(session.workspaceId, id);
    if (!existing) return jsonError("Social account not found.", 404);
    const body = await request.json().catch(() => ({}));
    const action = body?.action === "publish_test" ? "publish_test" : "connect";

    const workflowKey =
      action === "publish_test"
        ? existing.platform === "instagram"
          ? "publish_instagram"
          : existing.platform === "tiktok"
            ? "publish_tiktok"
            : existing.platform === "youtube"
              ? "publish_youtube"
              : null
        : "schedule_social_publication";

    if (!workflowKey) return jsonError("No publish workflow for this platform.", 409);
    const def = getWorkflowDefinition(workflowKey);
    if (!def?.manualTriggerEnabled) return jsonError("Workflow not triggerable.", 409);

    await upsertSocialAccount({
      workspaceId: session.workspaceId,
      platform: existing.platform,
      externalAccountId: existing.externalAccountId || undefined,
      accountName: existing.accountName,
      status: "pending",
    });

    if (!n8nConfigured()) {
      return NextResponse.json(
        {
          error: "n8n is not configured. Account remains disconnected/pending — nothing was marked connected.",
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
      entityType: "social_account",
      entityId: id,
      payload: {
        socialAccountId: id,
        platform: existing.platform,
        action,
      },
    });
    const executionId = await createExecution({
      workspaceId: session.workspaceId,
      workflowId: String(workflow.id),
      workflowKey,
      status: "queued",
      triggeredByUserId: session.user.id,
      entityType: "social_account",
      entityId: id,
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
        entityType: "social_account",
        entityId: id,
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
        nodeName: "nextjs.social",
        errorCode: result.unavailable ? "n8n_unavailable" : "n8n_http_error",
        detail: { message: result.error },
        retryable: Boolean(result.unavailable),
      });
      return NextResponse.json(
        { error: result.error, execution: { id: executionId, status: result.unavailable ? "unavailable" : "failed" } },
        { status: result.unavailable ? 503 : 502 },
      );
    }
    await updateExecution(executionId, { status: "running", n8nExecutionId: result.n8nExecutionId });
    return NextResponse.json({
      execution: { id: executionId, status: "running", workflowKey },
      note: "Connect/publish started in n8n. Connected status only updates after a signed callback with a real account/post id.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start social workflow.";
    return jsonError(message, 500);
  }
}
