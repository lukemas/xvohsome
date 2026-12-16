import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getRelease } from "@/lib/agent/queries";
import { deleteObject } from "@/lib/agent/storage";
import { trackSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedTrack(workspaceId: string, trackId: string) {
  const rows = await sql<{
    id: string;
    release_id: string;
    title: string;
    audio_asset_id: string | null;
  }>(
    `select t.id, t.release_id, t.title, t.audio_asset_id
     from tracks t
     join releases r on r.id = t.release_id
     where t.id = $1 and r.workspace_id = $2`,
    [trackId, workspaceId],
  );
  return rows[0] ?? null;
}

export async function PUT(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const track = await loadOwnedTrack(session.workspaceId, id);
    if (!track) return jsonError("Track not found.", 404);
    const parsed = trackSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    await sql(
      `update tracks set title = $1, bpm = $2, mood = $3, duration_seconds = $4, notes = $5, updated_at = now()
       where id = $6`,
      [
        parsed.data.title,
        parsed.data.bpm ?? null,
        parsed.data.mood ?? "",
        parsed.data.durationSeconds ?? null,
        parsed.data.notes ?? "",
        id,
      ],
    );
    const release = await getRelease(session.workspaceId, track.release_id);
    return NextResponse.json({ release });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update track.";
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const track = await loadOwnedTrack(session.workspaceId, id);
    if (!track) return jsonError("Track not found.", 404);
    if (track.audio_asset_id) {
      const assets = await sql<{ storage_backend: "local" | "supabase"; storage_key: string }>(
        `select storage_backend, storage_key from media_assets where id = $1`,
        [track.audio_asset_id],
      );
      await sql(`update tracks set audio_asset_id = null where id = $1`, [id]);
      await sql(`delete from media_assets where id = $1`, [track.audio_asset_id]);
      if (assets[0]) await deleteObject(assets[0].storage_backend, assets[0].storage_key);
    }
    await sql(`delete from tracks where id = $1`, [id]);
    await sql(
      `with ordered as (
         select id, row_number() over (order by position) as next_position
         from tracks where release_id = $1
       )
       update tracks t set position = ordered.next_position
       from ordered where t.id = ordered.id`,
      [track.release_id],
    );
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "track.deleted",
      summary: `Track removed: ${track.title}.`,
      entityType: "track",
      entityId: id,
    });
    const release = await getRelease(session.workspaceId, track.release_id);
    return NextResponse.json({ release });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete track.";
    return jsonError(message, 500);
  }
}
