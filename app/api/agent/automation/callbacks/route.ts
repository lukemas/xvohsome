import { NextResponse } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/agent/activity";
import { applyN8nDomainOutput } from "@/lib/agent/apply-n8n-output";
import { verifyInboundCallback } from "@/lib/agent/n8n/auth";
import { getExecutionById, recordWorkflowError, updateExecution } from "@/lib/agent/n8n/store";
import { zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

const callbackSchema = z.object({
  executionId: z.string().uuid(),
  status: z.enum(["running", "completed", "failed", "cancelled", "pending_approval"]),
  n8nExecutionId: z.string().trim().max(200).optional(),
  output: z.record(z.string(), z.unknown()).optional(),
  errorMessage: z.string().max(4000).optional(),
  error: z
    .object({
      nodeName: z.string().max(200).optional(),
      errorCode: z.string().max(120).optional(),
      detail: z.record(z.string(), z.unknown()).optional(),
      retryable: z.boolean().optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const auth = await verifyInboundCallback(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  try {
    const parsed = callbackSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: zodError(parsed.error) }, { status: 400 });
    }

    const existing = await getExecutionById(parsed.data.executionId);
    if (!existing) {
      return NextResponse.json({ error: "Execution not found." }, { status: 404 });
    }

    const finished = ["completed", "failed", "cancelled"].includes(parsed.data.status);
    await updateExecution(parsed.data.executionId, {
      status: parsed.data.status,
      n8nExecutionId: parsed.data.n8nExecutionId ?? null,
      output: parsed.data.output,
      errorMessage: parsed.data.errorMessage,
      finished,
    });

    if (parsed.data.status === "failed") {
      await recordWorkflowError({
        workspaceId: String(existing.workspace_id),
        executionId: parsed.data.executionId,
        workflowKey: String(existing.workflow_key),
        nodeName: parsed.data.error?.nodeName,
        errorCode: parsed.data.error?.errorCode || "workflow_failed",
        detail: parsed.data.error?.detail ?? { message: parsed.data.errorMessage ?? "" },
        retryable: Boolean(parsed.data.error?.retryable),
      });
    }

    let applied: Awaited<ReturnType<typeof applyN8nDomainOutput>> | null = null;
    if (
      parsed.data.output &&
      (parsed.data.status === "completed" ||
        parsed.data.status === "pending_approval" ||
        parsed.data.status === "failed")
    ) {
      applied = await applyN8nDomainOutput({
        workspaceId: String(existing.workspace_id),
        executionId: parsed.data.executionId,
        workflowKey: String(existing.workflow_key),
        status: parsed.data.status,
        output: parsed.data.output,
        entityType: existing.entity_type ? String(existing.entity_type) : null,
        entityId: existing.entity_id ? String(existing.entity_id) : null,
      });
    }

    await recordActivity({
      workspaceId: String(existing.workspace_id),
      actorUserId: null,
      eventType: `automation.${parsed.data.status}`,
      summary: `Workflow ${String(existing.workflow_key)} marked ${parsed.data.status} by n8n callback.`,
      entityType: "automation_execution",
      entityId: parsed.data.executionId,
    });

    return NextResponse.json({
      ok: true,
      applied: applied
        ? {
            campaignId: applied.campaignId ?? null,
            contentCount: applied.contentIds.length,
            approvalCount: applied.approvalIds.length,
            playlistCount: applied.playlistIds.length,
            outreachCount: applied.outreachIds.length,
            publicationCount: applied.publicationIds.length,
            scheduledPostCount: applied.scheduledPostIds.length,
            reportCount: applied.reportIds.length,
          }
        : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Callback handling failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
