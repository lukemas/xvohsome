import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured, triggerN8nWebhook } from "@/lib/agent/n8n/client";
import { getWorkflowDefinition } from "@/lib/agent/n8n/registry";
import { createExecution, getWorkflowByKey, updateExecution } from "@/lib/agent/n8n/store";
import { buildPhase2TriggerContext } from "@/lib/agent/phase2-trigger";
import {
  buildAndStoreDailyReport,
  collectDailyReportMetrics,
  listMarketingReports,
  summarizeDailyMetrics,
} from "@/lib/agent/phase5";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const [reports, liveMetrics] = await Promise.all([
      listMarketingReports(session.workspaceId, 20),
      collectDailyReportMetrics(session.workspaceId),
    ]);
    return NextResponse.json({
      reports,
      liveMetrics,
      liveSummary: summarizeDailyMetrics(liveMetrics),
      note: "Metrics come from workspace rows only. Nothing is invented.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load reports.";
    return jsonError(message, 500);
  }
}

/** Build a daily report from real DB counts. Optionally also asks n8n for enrichment. */
export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const body = (await request.json().catch(() => ({}))) as { triggerN8n?: boolean };
    const built = await buildAndStoreDailyReport({ workspaceId: session.workspaceId });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "report.daily_created",
      summary: built.summary,
      entityType: "marketing_report",
      entityId: built.id,
    });

    let n8nResult: Record<string, unknown> | null = null;
    if (body.triggerN8n) {
      const def = getWorkflowDefinition("daily_marketing_report");
      const workflow = await getWorkflowByKey("daily_marketing_report");
      if (!def || !workflow) return jsonError("Workflow registry missing.", 500);
      const ctx = await buildPhase2TriggerContext({
        workspaceId: session.workspaceId,
        workflowKey: "daily_marketing_report",
        payload: { reportId: built.id, metrics: built.metrics },
      });
      const appBase = process.env.APP_BASE_URL?.trim()?.replace(/\/$/, "") || "";
      const callbackUrl = appBase ? `${appBase}/api/agent/automation/callbacks` : "";

      if (!n8nConfigured()) {
        const executionId = await createExecution({
          workspaceId: session.workspaceId,
          workflowId: String(workflow.id),
          workflowKey: "daily_marketing_report",
          status: "unavailable",
          triggeredByUserId: session.user.id,
          triggerSource: "ui",
          entityType: "marketing_report",
          entityId: built.id,
          payload: ctx.input,
          errorMessage: "n8n is not configured.",
          idempotencyKey: `daily-report:${built.id}`,
        });
        await updateExecution(executionId, { finished: true, status: "unavailable" });
        n8nResult = { status: "unavailable", executionId, n8n: getN8nHealthSnapshot(null) };
      } else {
        const executionId = await createExecution({
          workspaceId: session.workspaceId,
          workflowId: String(workflow.id),
          workflowKey: "daily_marketing_report",
          status: "queued",
          triggeredByUserId: session.user.id,
          triggerSource: "ui",
          entityType: "marketing_report",
          entityId: built.id,
          payload: ctx.input,
          idempotencyKey: `daily-report:${built.id}`,
        });
        const triggered = await triggerN8nWebhook({
          webhookPath: String(workflow.n8n_webhook_path || def.n8nWebhookPath),
          payload: {
            executionId,
            workflowKey: "daily_marketing_report",
            workspaceId: session.workspaceId,
            callbackUrl,
            input: ctx.input,
            entityType: "marketing_report",
            entityId: built.id,
          },
        });
        if (!triggered.ok) {
          await updateExecution(executionId, {
            status: triggered.unavailable ? "unavailable" : "failed",
            errorMessage: triggered.error,
            finished: true,
          });
          n8nResult = {
            status: triggered.unavailable ? "unavailable" : "failed",
            executionId,
            error: triggered.error,
          };
        } else {
          await updateExecution(executionId, {
            status: "running",
            n8nExecutionId: triggered.n8nExecutionId,
          });
          n8nResult = { status: "running", executionId, n8nExecutionId: triggered.n8nExecutionId };
        }
      }
    }

    const reports = await listMarketingReports(session.workspaceId, 20);
    return NextResponse.json(
      {
        id: built.id,
        summary: built.summary,
        metrics: built.metrics,
        reports,
        n8n: n8nResult,
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create report.";
    return jsonError(message, 500);
  }
}
