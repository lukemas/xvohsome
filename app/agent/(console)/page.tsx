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
import type { CampaignSummary, ContentItem } from "@/lib/agent/phase2-types";
import type { OutreachMessage, PlaylistMatch } from "@/lib/agent/phase3-types";
import type { Publication, ScheduledPost } from "@/lib/agent/phase4-types";
import type { ActivityItem, ArtistProfile, ReleaseSummary } from "@/lib/agent/types";

type DashboardData = {
  profile: ArtistProfile | null;
  upcomingReleases: ReleaseSummary[];
  recentReleases: ReleaseSummary[];
  releaseCount: number;
  activity: ActivityItem[];
  recentExecutions: AutomationExecutionRow[];
  pendingApprovals: number;
  activeCampaigns: CampaignSummary[];
  pendingContent: ContentItem[];
  playlistStats: { playlists: number; matches: number; contacts: number; outreachDrafts: number };
  topMatches: PlaylistMatch[];
  outreachDrafts: OutreachMessage[];
  socialStats: {
    connectedAccounts: number;
    scheduled: number;
    published: number;
    queueOpen: number;
    analyticsSnapshots: number;
  };
  recentPublications: Publication[];
  upcomingScheduled: ScheduledPost[];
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
            <Link href="/agent/planner">
              <Button type="button">Social Planner</Button>
            </Link>
            <Link href="/agent/releases/new">
              <Button type="button" variant="ghost">
                New release
              </Button>
            </Link>
            <Link href="/agent/campaigns">
              <Button type="button" variant="ghost">
                Campaigns
              </Button>
            </Link>
            <Link href="/agent/approvals">
              <Button type="button" variant="ghost">
                Approvals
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
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Approvals</h2>
            <Link href="/agent/approvals" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Open
            </Link>
          </div>
          {data.pendingApprovals === 0 ? (
            <EmptyState
              title="No pending approvals"
              detail="Hybrid review requests appear when AI strategy or content workflows ask for review."
            />
          ) : (
            <p className="text-sm text-[#d8d2cc]">
              {data.pendingApprovals} pending approval request(s). Review them before anything moves further.
            </p>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Active campaigns</h2>
            <Link href="/agent/campaigns" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Open
            </Link>
          </div>
          {data.activeCampaigns.length === 0 ? (
            <EmptyState
              title="No active campaigns"
              detail="Create a campaign or start one from a release. Strategy generation needs n8n + OpenAI in n8n."
            />
          ) : (
            <ul className="space-y-2">
              {data.activeCampaigns.map((campaign) => (
                <li key={campaign.id}>
                  <Link
                    href={`/agent/campaigns/${campaign.id}`}
                    className="flex items-center justify-between rounded-xl border border-white/8 px-3 py-2 hover:bg-white/4"
                  >
                    <span>
                      <span className="block text-sm text-[#ece8e4]">{campaign.title}</span>
                      <span className="text-xs text-[#8f8a86]">{campaign.releaseTitle || "No release"}</span>
                    </span>
                    <StatusPill>{campaign.status}</StatusPill>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Content awaiting approval</h2>
            <Link href="/agent/content" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Studio
            </Link>
          </div>
          {data.pendingContent.length === 0 ? (
            <EmptyState
              title="No content pending"
              detail="Drafts appear here when Content Studio or generate_social_content marks them pending_approval."
            />
          ) : (
            <ul className="space-y-2">
              {data.pendingContent.map((item) => (
                <li key={item.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#ece8e4]">
                      {item.platform} · {item.contentType}
                    </p>
                    <StatusPill>{item.status}</StatusPill>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#8f8a86]">{item.caption || item.title || "Untitled"}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Playlist intelligence</h2>
            <Link href="/agent/playlists" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Open
            </Link>
          </div>
          <p className="text-sm text-[#d8d2cc]">
            {data.playlistStats?.playlists ?? 0} playlists · {data.playlistStats?.matches ?? 0} matches ·{" "}
            {data.playlistStats?.contacts ?? 0} contacts
          </p>
          {(data.topMatches ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-[#8f8a86]">No scored matches yet. Run discovery/scoring when Spotify is wired in n8n.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.topMatches.slice(0, 4).map((match) => (
                <li key={match.id} className="flex items-center justify-between text-sm">
                  <span className="text-[#d8d2cc]">{match.playlistName}</span>
                  <StatusPill>{match.effectiveScore.toFixed(0)}</StatusPill>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Outreach drafts</h2>
            <Link href="/agent/outreach" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Open
            </Link>
          </div>
          {(data.outreachDrafts ?? []).length === 0 ? (
            <EmptyState
              title="No outreach drafts"
              detail={`${data.playlistStats?.outreachDrafts ?? 0} draft(s) tracked. Preparation never auto-sends.`}
            />
          ) : (
            <ul className="space-y-2">
              {data.outreachDrafts.map((item) => (
                <li key={item.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#ece8e4]">{item.curatorName || item.subject || "Draft"}</p>
                    <StatusPill>{item.status}</StatusPill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Publishing</h2>
            <Link href="/agent/calendar" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Calendar
            </Link>
          </div>
          <p className="text-sm text-[#d8d2cc]">
            {data.socialStats?.connectedAccounts ?? 0} connected · {data.socialStats?.scheduled ?? 0} scheduled ·{" "}
            {data.socialStats?.published ?? 0} published · {data.socialStats?.queueOpen ?? 0} queued
          </p>
          {(data.upcomingScheduled ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-[#8f8a86]">No upcoming scheduled posts.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.upcomingScheduled.map((post) => (
                <li key={post.id} className="flex items-center justify-between text-sm">
                  <span className="text-[#d8d2cc]">
                    {post.platform} · {post.title || "Untitled"}
                  </span>
                  <StatusPill>{post.status}</StatusPill>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Recent publications</h2>
            <Link href="/agent/analytics" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Analytics
            </Link>
          </div>
          {(data.recentPublications ?? []).length === 0 ? (
            <EmptyState
              title="No publications yet"
              detail={`${data.socialStats?.analyticsSnapshots ?? 0} analytics snapshot(s). Nothing is invented.`}
            />
          ) : (
            <ul className="space-y-2">
              {data.recentPublications.map((pub) => (
                <li key={pub.id} className="flex items-center justify-between rounded-xl border border-white/8 px-3 py-2">
                  <span className="text-sm text-[#d8d2cc]">{pub.platform}</span>
                  <StatusPill>{pub.status}</StatusPill>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <UnavailableState
          title="AI recommendations"
          detail="OpenAI credentials belong in n8n. Use Campaigns → Generate strategy when n8n is configured."
        />
        <Link href="/agent/social" className="block">
          <UnavailableState
            title="Social OAuth"
            detail="Add accounts under Social Accounts. Connected only after n8n returns a real external id."
          />
        </Link>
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
