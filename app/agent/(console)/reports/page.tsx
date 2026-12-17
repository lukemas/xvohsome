"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Panel,
  StatusPill,
} from "@/components/agent/ui";
import type { DailyReportMetrics, MarketingReport } from "@/lib/agent/phase5-types";

export default function ReportsPage() {
  const [reports, setReports] = useState<MarketingReport[]>([]);
  const [liveMetrics, setLiveMetrics] = useState<DailyReportMetrics | null>(null);
  const [liveSummary, setLiveSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/reports");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load reports.");
      setReports(body.reports);
      setLiveMetrics(body.liveMetrics);
      setLiveSummary(body.liveSummary || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createReport(triggerN8n: boolean) {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ triggerN8n }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not create report.");
      setReports(body.reports);
      setNotice(
        body.n8n
          ? `${body.summary} · n8n: ${body.n8n.status}`
          : body.summary,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create report.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading reports" />;
  if (error && !liveMetrics) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Phase 5"
        title="Reports"
        description="Daily marketing summaries from real workspace rows. Optional n8n enrichment never invents metrics."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void createReport(false)}>
              Build daily report
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => void createReport(true)}>
              Build + ask n8n
            </Button>
          </div>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#d4a5a5]">{error}</p> : null}

      <Panel>
        <h2 className="mb-2 text-sm font-medium text-[#ece8e4]">Live snapshot</h2>
        <p className="text-sm text-[#d8d2cc]">{liveSummary || "No activity yet."}</p>
        {liveMetrics ? (
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["Releases", liveMetrics.releases],
                ["Active campaigns", liveMetrics.activeCampaigns],
                ["Pending approvals", liveMetrics.pendingApprovals],
                ["Content drafts", liveMetrics.contentDrafts],
                ["Approved content", liveMetrics.contentApproved],
                ["Playlists", liveMetrics.playlists],
                ["Outreach drafts", liveMetrics.outreachDrafts],
                ["Connected accounts", liveMetrics.connectedAccounts],
                ["Scheduled posts", liveMetrics.scheduledPosts],
                ["Publications", liveMetrics.publications],
                ["Analytics snapshots", liveMetrics.analyticsSnapshots],
                ["Open publish queue", liveMetrics.queueOpen],
                ["Executions (24h)", liveMetrics.recentExecutions],
                ["Failed (24h)", liveMetrics.failedExecutions],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-xl border border-white/8 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-[0.14em] text-[#8f8a86]">{label}</dt>
                <dd className="mt-1 text-lg text-[#ece8e4]">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Panel>

      <Panel className="mt-4">
        <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Saved reports</h2>
        {reports.length === 0 ? (
          <EmptyState
            title="No reports yet"
            detail="Build a daily report from current workspace counts. Numbers are never fabricated."
          />
        ) : (
          <ul className="space-y-3">
            {reports.map((report) => (
              <li key={report.id} className="rounded-xl border border-white/8 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#ece8e4]">{report.title}</p>
                  <StatusPill>{report.reportType}</StatusPill>
                </div>
                <p className="mt-1 text-sm text-[#d8d2cc]">{report.summary}</p>
                <p className="mt-2 text-xs text-[#8f8a86]">{report.createdAt}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
