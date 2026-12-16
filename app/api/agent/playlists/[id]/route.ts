import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import {
  deletePlaylist,
  getPlaylist,
  listCuratorContacts,
  listPlaylistMatches,
} from "@/lib/agent/phase3";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const playlist = await getPlaylist(session.workspaceId, id);
    if (!playlist) return jsonError("Playlist not found.", 404);
    const [matches, contacts] = await Promise.all([
      listPlaylistMatches(session.workspaceId, { playlistId: id }),
      listCuratorContacts(session.workspaceId, { playlistId: id }),
    ]);
    return NextResponse.json({ playlist, matches, contacts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load playlist.";
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const playlist = await getPlaylist(session.workspaceId, id);
    if (!playlist) return jsonError("Playlist not found.", 404);
    await deletePlaylist(session.workspaceId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete playlist.";
    return jsonError(message, 500);
  }
}
