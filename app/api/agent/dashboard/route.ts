import { NextResponse } from "next/server";
import { databaseMode } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured } from "@/lib/agent/n8n/client";
import { countPendingApprovals, ensureWorkflowRegistry, listExecutions } from "@/lib/agent/n8n/store";
import { listActiveCampaigns, listContentItems } from "@/lib/agent/phase2";
import { countPlaylistDiscovery, listOutreachMessages, listPlaylistMatches } from "@/lib/agent/phase3";
import { countSocialPublishing, listPublications, listScheduledPosts } from "@/lib/agent/phase4";
import { getProfile, listActivity, listReleases } from "@/lib/agent/queries";
import { activeStorageBackend, supabaseConfigured } from "@/lib/agent/storage";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    await ensureWorkflowRegistry();
    const [
      profile,
      releases,
      activity,
      executions,
      pendingApprovals,
      campaigns,
      pendingContent,
      playlistStats,
      topMatches,
      outreachDrafts,
      socialStats,
      recentPublications,
      upcomingScheduled,
    ] = await Promise.all([
      getProfile(session.workspaceId),
      listReleases(session.workspaceId),
      listActivity(session.workspaceId, 12),
      listExecutions(session.workspaceId, 6),
      countPendingApprovals(session.workspaceId),
      listActiveCampaigns(session.workspaceId, 6),
      listContentItems(session.workspaceId, { status: "pending_approval" }),
      countPlaylistDiscovery(session.workspaceId),
      listPlaylistMatches(session.workspaceId).then((rows) => rows.slice(0, 6)),
      listOutreachMessages(session.workspaceId, { status: "draft_prepared" }),
      countSocialPublishing(session.workspaceId),
      listPublications(session.workspaceId, 6),
      listScheduledPosts(session.workspaceId, { status: "scheduled" }).then((rows) => rows.slice(0, 6)),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = releases.filter((release) => release.releaseDate && release.releaseDate >= today);
    const n8n = getN8nHealthSnapshot(n8nConfigured() ? null : null);
    const spotifyConfigured = Boolean(
      (process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim()) ||
        process.env.N8N_WEBHOOK_BASE_URL?.trim(),
    );
    return NextResponse.json({
      profile,
      upcomingReleases: upcoming,
      recentReleases: releases.slice(0, 6),
      releaseCount: releases.length,
      activity,
      recentExecutions: executions,
      pendingApprovals,
      activeCampaigns: campaigns,
      pendingContent: pendingContent.slice(0, 8),
      playlistStats,
      topMatches,
      outreachDrafts: outreachDrafts.slice(0, 6),
      socialStats,
      recentPublications,
      upcomingScheduled,
      integrations: {
        database: databaseMode(),
        storage: activeStorageBackend(),
        supabaseStorage: supabaseConfigured() ? "configured" : "unavailable",
        n8n: n8n.status,
        openai: n8nConfigured() ? "n8n_only" : "n8n_only_unavailable",
        spotify:
          process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim()
            ? "configured"
            : n8nConfigured()
              ? "n8n_preferred"
              : spotifyConfigured
                ? "partial"
                : "unavailable",
        meta: socialStats.connectedAccounts > 0 ? "accounts_present" : "unavailable",
        tiktok: socialStats.connectedAccounts > 0 ? "accounts_present" : "unavailable",
        youtube: socialStats.connectedAccounts > 0 ? "accounts_present" : "unavailable",
      },
      n8n,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load dashboard.";
    return jsonError(message, 500);
  }
}
