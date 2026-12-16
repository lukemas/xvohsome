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
  UnavailableState,
} from "@/components/agent/ui";
import type { AnalyticsSnapshot, Publication } from "@/lib/agent/phase4-types";

export default function AnalyticsPage() {
  const [snapshots, setSnapshots] = useState<AnalyticsSnapshot[]>([]);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/analytics");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load analytics.");
      setSnapshots(body.snapshots);
      setPublications(body.publications);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function collect() {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/analytics", { method: "POST" });
      const body = await res.json();
      setNotice(body.error || body.note || `collect_social_analytics: ${body.execution?.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Collection failed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading analytics" />;
  if (error && snapshots.length === 0 && publications.length === 0) {
    return <ErrorState message={error} onRetry={load} />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Phase 4/5"
        title="Analytics"
        description="Performance snapshots collected from connected platforms. Empty charts are intentional when nothing has been collected — no placeholder numbers."
        actions={
          <Button type="button" disabled={busy} onClick={() => void collect()}>
            {busy ? "Starting…" : "Collect metrics"}
          </Button>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="No fabricated metrics"
          detail="Snapshots only appear after n8n returns real metric payloads. Publications list only rows with real platform responses."
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Snapshots</h2>
          {snapshots.length === 0 ? (
            <EmptyState
              title="No snapshots yet"
              detail="Connect social accounts and run Collect metrics when n8n + platform APIs are configured."
            />
          ) : (
            <ul className="space-y-3">
              {snapshots.map((snap) => (
                <li key={snap.id} className="rounded-xl border border-white/8 px-3 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#ece8e4]">
                      {snap.platform} · {snap.periodStart} → {snap.periodEnd}
                    </p>
                    <StatusPill>{snap.source}</StatusPill>
                  </div>
                  <pre className="mt-2 overflow-x-auto text-xs text-[#cfc8c2]">
                    {JSON.stringify(snap.metrics, null, 2)}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Recent publications</h2>
          {publications.length === 0 ? (
            <EmptyState
              title="No publications recorded"
              detail="Successful publishes from n8n callbacks with real post ids/urls will show here."
            />
          ) : (
            <ul className="space-y-2">
              {publications.map((pub) => (
                <li key={pub.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#ece8e4]">{pub.platform}</p>
                    <StatusPill>{pub.status}</StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-[#8f8a86]">
                    {new Date(pub.publishedAt).toLocaleString()}
                    {pub.externalPostId ? ` · ${pub.externalPostId}` : ""}
                  </p>
                  {pub.externalUrl ? (
                    <a
                      href={pub.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs text-[#a894b0]"
                    >
                      Open post
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
