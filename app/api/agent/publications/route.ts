import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured, triggerN8nWebhook } from "@/lib/agent/n8n/client";
import { getWorkflowDefinition } from "@/lib/agent/n8n/registry";
import {
  createExecution,
  getWorkflowByKey,
  recordWorkflowError,
  updateExecution,
} from "@/lib/agent/n8n/store";
import { getContentItem } from "@/lib/agent/phase2";
import { buildPhase2TriggerContext } from "@/lib/agent/phase2-trigger";
import {
  enqueuePublication,
  listPublicationQueue,
  listPublications,
  platformPublishWorkflow,
  upsertScheduledPost,
} from "@/lib/agent/phase4";
import { publishQueueSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const [publications, queue] = await Promise.all([
      listPublications(session.workspaceId),
      listPublicationQueue(session.workspaceId),
    ]);
    return NextResponse.json({ publications, queue });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list publications.";
    return jsonError(message, 500);
  }
}

/** Queue approved content for publish/schedule via n8n. Never fakes a published result. */
export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = publishQueueSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const content = await getContentItem(session.workspaceId, parsed.data.contentItemId);
    if (!content) return jsonError("Content item not found.", 404);
    if (content.status !== "approved") {
      return jsonError("Only approved content can be queued for publishing.", 409);
    }

    const workflowKey = parsed.data.triggerNow
      ? platformPublishWorkflow(parsed.data.platform)
      : "schedule_social_publication";
    if (!workflowKey) return jsonError("Unsupported platform for publishing.", 409);

    const queueId = await enqueuePublication({
      workspaceId: session.workspaceId,
      platform: parsed.data.platform,
      status: "queued",
      entityType: "content_item",
      entityId: content.id,
      scheduledFor: parsed.data.scheduledFor,
      idempotencyKey: `publish:${parsed.data.platform}:${content.id}:${parsed.data.scheduledFor || "now"}`,
      payload: {
        contentItemId: content.id,
        socialAccountId: parsed.data.socialAccountId,
        caption: content.caption,
        title: content.title,
      },
    });

    await upsertScheduledPost({
      workspaceId: session.workspaceId,
      platform: parsed.data.platform,
      socialAccountId: parsed.data.socialAccountId,
      contentItemId: content.id,
      publicationQueueId: queueId,
      title: content.title,
      caption: content.caption,
      scheduledFor: parsed.data.scheduledFor,
      status: parsed.data.scheduledFor ? "scheduled" : "draft",
    });

    if (!n8nConfigured()) {
      return NextResponse.json(
        {
          queueId,
          error: "Queued locally, but n8n is not configured — nothing was published.",
          n8n: getN8nHealthSnapshot(null),
        },
        { status: 503 },
      );
    }

    const def = getWorkflowDefinition(workflowKey);
    const workflow = await getWorkflowByKey(workflowKey);
    if (!def?.manualTriggerEnabled || !workflow) {
      return jsonError("Publish workflow is not triggerable.", 409);
    }

    const context = await buildPhase2TriggerContext({
      workspaceId: session.workspaceId,
      workflowKey,
      entityType: "content_item",
      entityId: content.id,
      payload: {
        contentItemId: content.id,
        publicationQueueId: queueId,
        platform: parsed.data.platform,
        socialAccountId: parsed.data.socialAccountId,
        scheduledFor: parsed.data.scheduledFor,
        caption: content.caption,
      },
    });
    const executionId = await createExecution({
      workspaceId: session.workspaceId,
      workflowId: String(workflow.id),
      workflowKey,
      status: "queued",
      triggeredByUserId: session.user.id,
      entityType: "content_item",
      entityId: content.id,
      payload: context.input,
      idempotencyKey: `exec:${queueId}:${workflowKey}`,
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
        nodeName: "nextjs.publish",
        errorCode: result.unavailable ? "n8n_unavailable" : "n8n_http_error",
        detail: { message: result.error },
        retryable: Boolean(result.unavailable),
      });
      return NextResponse.json(
        { queueId, error: result.error, execution: { id: executionId } },
        { status: result.unavailable ? 503 : 502 },
      );
    }
    await updateExecution(executionId, { status: "running", n8nExecutionId: result.n8nExecutionId });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "publication.queued",
      summary: `Queued ${parsed.data.platform} publish for approved content. Awaiting real platform response.`,
      entityType: "publication_queue",
      entityId: queueId,
    });
    return NextResponse.json({
      queueId,
      execution: { id: executionId, status: "running", workflowKey },
      note: "Publish/schedule started. Published status only appears after a signed n8n callback with a real post id/url.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not queue publication.";
    return jsonError(message, 500);
  }
}
