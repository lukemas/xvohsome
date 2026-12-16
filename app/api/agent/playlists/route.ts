import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { listPlaylistMatches, listPlaylists, upsertPlaylist } from "@/lib/agent/phase3";
import { playlistSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const url = new URL(request.url);
    const releaseId = url.searchParams.get("releaseId") || undefined;
    const [playlists, matches] = await Promise.all([
      listPlaylists(session.workspaceId),
      listPlaylistMatches(session.workspaceId, releaseId ? { releaseId } : undefined),
    ]);
    return NextResponse.json({ playlists, matches });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list playlists.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = playlistSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const id = await upsertPlaylist({
      workspaceId: session.workspaceId,
      ...parsed.data,
      discoverySource: parsed.data.discoverySource || "manual",
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "playlist.upserted",
      summary: `Playlist saved: ${parsed.data.name}.`,
      entityType: "playlist",
      entityId: id,
    });
    const playlists = await listPlaylists(session.workspaceId);
    return NextResponse.json({ id, playlists }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save playlist.";
    return jsonError(message, 500);
  }
}
