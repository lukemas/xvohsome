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
import {
  decideApproval,
  getApproval,
  getCampaign,
  getContentItem,
  updateCampaign,
  updateContentItem,
} from "@/lib/agent/phase2";
import { buildPhase2TriggerContext } from "@/lib/agent/phase2-trigger";
import { updateOutreachMessage } from "@/lib/agent/phase3";
import { approvalDecisionSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getApproval(session.workspaceId, id);
    if (!existing) return jsonError("Approval request not found.", 404);
    if (existing.status !== "pending") return jsonError("This approval is already decided.", 409);

    const parsed = approvalDecisionSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));

    const approval = await decideApproval({
      workspaceId: session.workspaceId,
      approvalId: id,
      decision: parsed.data.decision,
      userId: session.user.id,
      notes: parsed.data.notes,
    });

    if (existing.entityType === "campaign" && existing.entityId) {
      await updateCampaign(session.workspaceId, existing.entityId, {
        approvalStatus: parsed.data.decision,
        status: parsed.data.decision === "approved" ? "active" : "paused",
      });
    }
    if (existing.entityType === "content_item" && existing.entityId) {
      await updateContentItem(session.workspaceId, existing.entityId, {
        status: parsed.data.decision === "approved" ? "approved" : "rejected",
      });
    }
    if (existing.entityType === "outreach_message" && existing.entityId) {
      await updateOutreachMessage(session.workspaceId, existing.entityId, {
        status: parsed.data.decision === "approved" ? "approved" : "rejected",
        notes: parsed.data.notes,
      });
    }

    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: `approval.${parsed.data.decision}`,
      summary: `Approval ${parsed.data.decision}: ${existing.title}.`,
      entityType: "approval_request",
      entityId: id,
    });

    let nextExecution: { id: string; status: string; workflowKey: string } | null = null;
    let nextError: string | null = null;

    if (
      parsed.data.decision === "approved" &&
      parsed.data.triggerNext !== false &&
      existing.entityType === "campaign" &&
      existing.entityId
    ) {
      const campaign = await getCampaign(session.workspaceId, existing.entityId);
      const def = getWorkflowDefinition("generate_social_content");
      if (campaign && def?.manualTriggerEnabled) {
        const workflow = await getWorkflowByKey("generate_social_content");
        if (!workflow) {
          nextError = "generate_social_content registry entry missing.";
        } else if (!n8nConfigured()) {
          nextError = "n8n is not configured; content generation was not started.";
        } else {
          const context = await buildPhase2TriggerContext({
            workspaceId: session.workspaceId,
            workflowKey: "generate_social_content",
            entityType: "campaign",
            entityId: campaign.id,
            payload: {
              campaignId: campaign.id,
              releaseId: campaign.releaseId,
              strategySummary: campaign.strategySummary,
            },
          });
          const executionId = await createExecution({
            workspaceId: session.workspaceId,
            workflowId: String(workflow.id),
            workflowKey: "generate_social_content",
            status: "queued",
            idempotencyKey: `approval:${id}:generate_social_content`,
            triggeredByUserId: session.user.id,
            triggerSource: "ui",
            entityType: "campaign",
            entityId: campaign.id,
            payload: context.input,
          });
          const appBase = process.env.APP_BASE_URL?.trim()?.replace(/\/$/, "") || "";
          const callbackUrl = appBase ? `${appBase}/api/agent/automation/callbacks` : "";
          const result = await triggerN8nWebhook({
            webhookPath: String(workflow.n8n_webhook_path || def.n8nWebhookPath),
            payload: {
              executionId,
              workspaceId: session.workspaceId,
              workflowKey: "generate_social_content",
              callbackUrl,
              input: context.input,
              entityType: "campaign",
              entityId: campaign.id,
              triggeredByUserId: session.user.id,
              approvalId: id,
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
              workflowKey: "generate_social_content",
              nodeName: "nextjs.approval_next",
              errorCode: result.unavailable ? "n8n_unavailable" : "n8n_http_error",
              detail: { message: result.error },
              retryable: Boolean(result.unavailable),
            });
            nextError = result.error;
            nextExecution = {
              id: executionId,
              status: result.unavailable ? "unavailable" : "failed",
              workflowKey: "generate_social_content",
            };
          } else {
            await updateExecution(executionId, {
              status: "running",
              n8nExecutionId: result.n8nExecutionId,
            });
            nextExecution = {
              id: executionId,
              status: "running",
              workflowKey: "generate_social_content",
            };
          }
        }
      }
    }

    // Content approvals do not auto-publish — publishing is Increment D.
    if (existing.entityType === "content_item" && existing.entityId && parsed.data.decision === "approved") {
      const item = await getContentItem(session.workspaceId, existing.entityId);
      if (item && item.status === "approved") {
        // Explicit no-op publish; keep status approved until social publishing ships.
      }
    }

    return NextResponse.json({
      approval,
      nextExecution,
      nextError,
      n8n: getN8nHealthSnapshot(n8nConfigured() ? null : null),
      note:
        parsed.data.decision === "approved" && existing.entityType === "content_item"
          ? "Content approved. Social publishing workflows are not live yet — nothing was posted."
          : parsed.data.decision === "approved" && existing.entityType === "outreach_message"
            ? "Outreach draft approved. Nothing was emailed automatically."
            : undefined,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not decide approval.";
    return jsonError(message, 500);
  }
}
