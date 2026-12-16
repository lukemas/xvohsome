"use client";

import Link from "next/link";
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
import type { AutomationExecutionRow, N8nHealth } from "@/lib/agent/n8n/types";
import type { ActivityItem, ArtistProfile, ReleaseSummary } from "@/lib/agent/types";

type DashboardData = {
  profile: ArtistProfile | null;
  upcomingReleases: ReleaseSummary[];
  recentReleases: ReleaseSummary[];
  releaseCount: number;
  activity: ActivityItem[];
  recentExecutions: AutomationExecutionRow[];
  pendingApprovals: number;
  integrations: Record<string, string>;
  n8n: N8nHealth;
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/dashboard");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load dashboard.");
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading dashboard" />;
  if (error || !data) return <ErrorState message={error || "Dashboard unavailable."} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Command center"
        title="Dashboard"
        description="Live workspace data from Supabase/Postgres. Automation status comes from the n8n integration layer; missing platforms stay unavailable."
        actions={
          <>
            <Link href="/agent/releases/new">
              <Button type="button">New release</Button>
            </Link>
            <Link href="/agent/automation">
              <Button type="button" variant="ghost">
                Automation
              </Button>
            </Link>
          </>
        }
      />

      {data.integrations.database === "pglite" ? (
        <p className="mb-4 rounded-xl border border-[#a894b0]/30 bg-[#8d7a98]/10 px-3 py-2 text-sm text-[#d8d0dc]">
          Development database: embedded PGlite. Set DATABASE_URL to use PostgreSQL or Supabase.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-4">
        <Panel>
          <p className="text-xs uppercase tracking-[0.16em] text-[#8f8a86]">Artist</p>
          <p className="mt-2 text-xl text-[#ece8e4]">{data.profile?.artistName ?? "No profile"}</p>
          <p className="mt-2 text-sm text-[#9a958f]">{data.profile?.genres.join(" · ") || "Genres not set"}</p>
        </Panel>
        <Panel>
          <p className="text-xs uppercase tracking-[0.16em] text-[#8f8a86]">Releases</p>
          <p className="mt-2 text-xl text-[#ece8e4]">{data.releaseCount}</p>
          <p className="mt-2 text-sm text-[#9a958f]">Stored in this workspace</p>
        </Panel>
        <Panel>
          <p className="text-xs uppercase tracking-[0.16em] text-[#8f8a86]">Storage</p>
          <p className="mt-2 text-xl text-[#ece8e4]">
            {data.integrations.storage === "supabase" ? "Supabase" : "Local disk"}
          </p>
          <p className="mt-2 text-sm text-[#9a958f]">
            {data.integrations.supabaseStorage === "configured"
              ? "Supabase Storage is configured."
              : "Supabase Storage is not configured."}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs uppercase tracking-[0.16em] text-[#8f8a86]">n8n</p>
          <p className="mt-2 text-xl text-[#ece8e4]">{data.n8n.status}</p>
          <p className="mt-2 text-sm text-[#9a958f]">{data.n8n.detail}</p>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Upcoming releases</h2>
          {data.upcomingReleases.length === 0 ? (
            <EmptyState title="No upcoming releases" detail="Add a release with a future or today’s date." />
          ) : (
            <ReleaseList releases={data.upcomingReleases} />
          )}
        </Panel>
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Recent automation</h2>
            <Link href="/agent/automation" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Open
            </Link>
          </div>
          {data.recentExecutions.length === 0 ? (
            <EmptyState
              title="No workflow executions yet"
              detail="Configure n8n, then run the smoke workflow from Automation. Domain workflows stay pending."
            />
          ) : (
            <ul className="space-y-3">
              {data.recentExecutions.map((item) => (
                <li key={item.id} className="border-b border-white/6 pb-3 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#d8d2cc]">{item.workflowKey}</p>
                    <StatusPill>{item.status}</StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-[#7d7874]">{new Date(item.createdAt).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Recent activity</h2>
          {data.activity.length === 0 ? (
            <EmptyState title="No activity yet" detail="Profile edits, releases, and uploads will appear here." />
          ) : (
            <ul className="space-y-3">
              {data.activity.map((item) => (
                <li key={item.id} className="border-b border-white/6 pb-3 last:border-0">
                  <p className="text-sm text-[#d8d2cc]">{item.summary}</p>
                  <p className="mt-1 text-xs text-[#7d7874]">{new Date(item.createdAt).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Approvals</h2>
          {data.pendingApprovals === 0 ? (
            <EmptyState
              title="No pending approvals"
              detail="Hybrid review requests will appear here when AI or outreach workflows create them."
            />
          ) : (
            <p className="text-sm text-[#d8d2cc]">{data.pendingApprovals} pending approval request(s).</p>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <UnavailableState title="Active campaigns" detail="Campaign generation arrives in Phase 2 via n8n." />
        <UnavailableState title="Scheduled posts" detail="Social scheduling arrives later. No posts are invented here." />
        <UnavailableState
          title="Content awaiting approval"
          detail={
            data.pendingApprovals > 0
              ? `${data.pendingApprovals} approval row(s) exist in the database.`
              : "Content Studio arrives in Phase 2."
          }
        />
        <UnavailableState title="Recent publications" detail="Publishing history requires platform OAuth and n8n publish workflows." />
        <UnavailableState title="Playlist discovery" detail="Spotify playlist research arrives in Phase 3." />
        <UnavailableState title="Outreach statistics" detail="Curator outreach arrives in Phase 3." />
        <UnavailableState title="Marketing performance" detail="Analytics arrives in Phase 5. No metrics are fabricated." />
        <UnavailableState
          title="AI recommendations"
          detail="OpenAI credentials belong in n8n. Strategy workflows are registered but not implemented yet."
        />
      </div>
    </div>
  );
}

function ReleaseList({ releases }: { releases: ReleaseSummary[] }) {
  return (
    <ul className="space-y-2">
      {releases.map((release) => (
        <li key={release.id}>
          <Link
            href={`/agent/releases/${release.id}`}
            className="flex items-center justify-between rounded-xl border border-white/8 px-3 py-2 hover:bg-white/4"
          >
            <span>
              <span className="block text-sm text-[#ece8e4]">{release.title}</span>
              <span className="text-xs text-[#8f8a86]">{release.releaseDate || "No date"}</span>
            </span>
            <StatusPill>{release.releaseType}</StatusPill>
          </Link>
        </li>
      ))}
    </ul>
  );
}
