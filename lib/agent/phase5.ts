import { sql } from "./db";
import type { DailyReportMetrics, MarketingReport, ScheduledTask } from "./phase5-types";

function asIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function mapTask(row: Record<string, unknown>): ScheduledTask {
  return {
    id: String(row.id),
    workflowKey: String(row.workflow_key),
    cronExpression: String(row.cron_expression ?? ""),
    runAt: asIso(row.run_at),
    enabled: Boolean(row.enabled),
    lastRunExecutionId: row.last_run_execution_id ? String(row.last_run_execution_id) : null,
    notes: String(row.notes ?? ""),
    createdAt: asIso(row.created_at) || new Date().toISOString(),
    updatedAt: asIso(row.updated_at) || new Date().toISOString(),
  };
}

function mapReport(row: Record<string, unknown>): MarketingReport {
  const metrics =
    row.metrics && typeof row.metrics === "object" && !Array.isArray(row.metrics)
      ? (row.metrics as Record<string, unknown>)
      : {};
  const reportType = String(row.report_type ?? "daily");
  return {
    id: String(row.id),
    reportType:
      reportType === "weekly" || reportType === "custom" ? reportType : "daily",
    title: String(row.title ?? ""),
    periodStart: asIso(row.period_start),
    periodEnd: asIso(row.period_end),
    summary: String(row.summary ?? ""),
    metrics,
    sourceExecutionId: row.source_execution_id ? String(row.source_execution_id) : null,
    createdAt: asIso(row.created_at) || new Date().toISOString(),
    updatedAt: asIso(row.updated_at) || new Date().toISOString(),
  };
}

export async function listScheduledTasks(workspaceId: string): Promise<ScheduledTask[]> {
  const rows = await sql(
    `select * from scheduled_tasks where workspace_id = $1 order by enabled desc, workflow_key asc`,
    [workspaceId],
  );
  return rows.map(mapTask);
}

export async function upsertScheduledTask(input: {
  workspaceId: string;
  id?: string;
  workflowKey: string;
  cronExpression?: string;
  runAt?: string | null;
  enabled?: boolean;
  notes?: string;
  lastRunExecutionId?: string | null;
}): Promise<string> {
  if (input.id) {
    await sql(
      `update scheduled_tasks set
        workflow_key = $3,
        cron_expression = coalesce($4, cron_expression),
        run_at = $5,
        enabled = coalesce($6, enabled),
        notes = coalesce($7, notes),
        last_run_execution_id = coalesce($8, last_run_execution_id),
        updated_at = now()
       where workspace_id = $1 and id = $2`,
      [
        input.workspaceId,
        input.id,
        input.workflowKey,
        input.cronExpression ?? null,
        input.runAt ?? null,
        input.enabled ?? null,
        input.notes ?? null,
        input.lastRunExecutionId ?? null,
      ],
    );
    return input.id;
  }

  const id = crypto.randomUUID();
  await sql(
    `insert into scheduled_tasks (
      id, workspace_id, workflow_key, cron_expression, run_at, enabled, notes, last_run_execution_id
    ) values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      input.workspaceId,
      input.workflowKey,
      input.cronExpression ?? "",
      input.runAt ?? null,
      input.enabled ?? false,
      input.notes ?? "",
      input.lastRunExecutionId ?? null,
    ],
  );
  return id;
}

export async function deleteScheduledTask(workspaceId: string, id: string): Promise<void> {
  await sql(`delete from scheduled_tasks where workspace_id = $1 and id = $2`, [
    workspaceId,
    id,
  ]);
}

export async function collectDailyReportMetrics(workspaceId: string): Promise<DailyReportMetrics> {
  const [
    releases,
    activeCampaigns,
    pendingApprovals,
    contentDrafts,
    contentApproved,
    playlists,
    outreachDrafts,
    connectedAccounts,
    scheduledPosts,
    publications,
    analyticsSnapshots,
    recentExecutions,
    failedExecutions,
    queueOpen,
  ] = await Promise.all([
    sql<{ count: string }>(`select count(*)::text as count from releases where workspace_id = $1`, [
      workspaceId,
    ]),
    sql<{ count: string }>(
      `select count(*)::text as count from campaigns where workspace_id = $1 and status in ('planning','active')`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from approval_requests where workspace_id = $1 and status = 'pending'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from content_items where workspace_id = $1 and status in ('draft','pending_approval')`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from content_items where workspace_id = $1 and status = 'approved'`,
      [workspaceId],
    ),
    sql<{ count: string }>(`select count(*)::text as count from playlists where workspace_id = $1`, [
      workspaceId,
    ]),
    sql<{ count: string }>(
      `select count(*)::text as count from outreach_messages where workspace_id = $1 and status = 'draft_prepared'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from social_accounts where workspace_id = $1 and status = 'connected'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from scheduled_posts where workspace_id = $1 and status = 'scheduled'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from publications where workspace_id = $1 and status = 'published'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from analytics_snapshots where workspace_id = $1`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from automation_executions
       where workspace_id = $1 and created_at >= now() - interval '1 day'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from automation_executions
       where workspace_id = $1 and status = 'failed' and created_at >= now() - interval '1 day'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from publication_queue
       where workspace_id = $1 and status in ('queued','approved','publishing')`,
      [workspaceId],
    ),
  ]);

  return {
    releases: Number(releases[0]?.count ?? 0),
    activeCampaigns: Number(activeCampaigns[0]?.count ?? 0),
    pendingApprovals: Number(pendingApprovals[0]?.count ?? 0),
    contentDrafts: Number(contentDrafts[0]?.count ?? 0),
    contentApproved: Number(contentApproved[0]?.count ?? 0),
    playlists: Number(playlists[0]?.count ?? 0),
    outreachDrafts: Number(outreachDrafts[0]?.count ?? 0),
    connectedAccounts: Number(connectedAccounts[0]?.count ?? 0),
    scheduledPosts: Number(scheduledPosts[0]?.count ?? 0),
    publications: Number(publications[0]?.count ?? 0),
    analyticsSnapshots: Number(analyticsSnapshots[0]?.count ?? 0),
    recentExecutions: Number(recentExecutions[0]?.count ?? 0),
    failedExecutions: Number(failedExecutions[0]?.count ?? 0),
    queueOpen: Number(queueOpen[0]?.count ?? 0),
  };
}

export function summarizeDailyMetrics(metrics: DailyReportMetrics): string {
  return [
    `${metrics.activeCampaigns} active campaign(s)`,
    `${metrics.pendingApprovals} pending approval(s)`,
    `${metrics.publications} published post(s)`,
    `${metrics.scheduledPosts} scheduled`,
    `${metrics.outreachDrafts} outreach draft(s)`,
    `${metrics.failedExecutions} failed automation run(s) in the last day`,
  ].join(" · ");
}

export async function createMarketingReport(input: {
  workspaceId: string;
  reportType?: MarketingReport["reportType"];
  title?: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  summary?: string;
  metrics: Record<string, unknown>;
  sourceExecutionId?: string | null;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into marketing_reports (
      id, workspace_id, report_type, title, period_start, period_end, summary, metrics, source_execution_id
    ) values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
    [
      id,
      input.workspaceId,
      input.reportType ?? "daily",
      input.title ?? "Daily marketing report",
      input.periodStart ?? null,
      input.periodEnd ?? null,
      input.summary ?? "",
      JSON.stringify(input.metrics),
      input.sourceExecutionId ?? null,
    ],
  );
  return id;
}

export async function listMarketingReports(
  workspaceId: string,
  limit = 20,
): Promise<MarketingReport[]> {
  const rows = await sql(
    `select * from marketing_reports where workspace_id = $1 order by created_at desc limit $2`,
    [workspaceId, limit],
  );
  return rows.map(mapReport);
}

export async function buildAndStoreDailyReport(input: {
  workspaceId: string;
  sourceExecutionId?: string | null;
}): Promise<{ id: string; metrics: DailyReportMetrics; summary: string }> {
  const metrics = await collectDailyReportMetrics(input.workspaceId);
  const summary = summarizeDailyMetrics(metrics);
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);
  const id = await createMarketingReport({
    workspaceId: input.workspaceId,
    reportType: "daily",
    title: `Daily marketing report · ${periodEnd.toISOString().slice(0, 10)}`,
    periodStart: periodStart.toISOString(),
    periodEnd: periodEnd.toISOString(),
    summary,
    metrics: { ...metrics, invented: false },
    sourceExecutionId: input.sourceExecutionId ?? null,
  });
  return { id, metrics, summary };
}
