import { NextResponse } from "next/server";
import { databaseMode } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured } from "@/lib/agent/n8n/client";
import { countPendingApprovals, ensureWorkflowRegistry, listExecutions } from "@/lib/agent/n8n/store";
import { listActiveCampaigns, listContentItems } from "@/lib/agent/phase2";
import { getProfile, listActivity, listReleases } from "@/lib/agent/queries";
import { activeStorageBackend, supabaseConfigured } from "@/lib/agent/storage";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    await ensureWorkflowRegistry();
    const [profile, releases, activity, executions, pendingApprovals, campaigns, pendingContent] =
      await Promise.all([
        getProfile(session.workspaceId),
        listReleases(session.workspaceId),
        listActivity(session.workspaceId, 12),
        listExecutions(session.workspaceId, 6),
        countPendingApprovals(session.workspaceId),
        listActiveCampaigns(session.workspaceId, 6),
        listContentItems(session.workspaceId, { status: "pending_approval" }),
      ]);
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = releases.filter((release) => release.releaseDate && release.releaseDate >= today);
    const n8n = getN8nHealthSnapshot(n8nConfigured() ? null : null);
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
      integrations: {
        database: databaseMode(),
        storage: activeStorageBackend(),
        supabaseStorage: supabaseConfigured() ? "configured" : "unavailable",
        n8n: n8n.status,
        openai: n8nConfigured() ? "n8n_only" : "n8n_only_unavailable",
        spotify: "unavailable",
        meta: "unavailable",
        tiktok: "unavailable",
        youtube: "unavailable",
      },
      n8n,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load dashboard.";
    return jsonError(message, 500);
  }
}
