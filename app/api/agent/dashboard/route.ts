import { NextResponse } from "next/server";
import { databaseMode } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getProfile, listActivity, listReleases } from "@/lib/agent/queries";
import { activeStorageBackend, supabaseConfigured } from "@/lib/agent/storage";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const [profile, releases, activity] = await Promise.all([
      getProfile(session.workspaceId),
      listReleases(session.workspaceId),
      listActivity(session.workspaceId, 12),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = releases.filter((release) => release.releaseDate && release.releaseDate >= today);
    return NextResponse.json({
      profile,
      upcomingReleases: upcoming,
      recentReleases: releases.slice(0, 6),
      releaseCount: releases.length,
      activity,
      integrations: {
        database: databaseMode(),
        storage: activeStorageBackend(),
        supabaseStorage: supabaseConfigured() ? "configured" : "unavailable",
        openai: "unavailable",
        spotify: "unavailable",
        meta: "unavailable",
        tiktok: "unavailable",
        youtube: "unavailable",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load dashboard.";
    return jsonError(message, 500);
  }
}
