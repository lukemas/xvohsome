import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getRelease } from "@/lib/agent/queries";
import { deleteObject } from "@/lib/agent/storage";
import { releaseSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const release = await getRelease(session.workspaceId, id);
    if (!release) return jsonError("Release not found.", 404);
    return NextResponse.json({ release });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load release.";
    return jsonError(message, 500);
  }
}

export async function PUT(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const existing = await getRelease(session.workspaceId, id);
    if (!existing) return jsonError("Release not found.", 404);
    const parsed = releaseSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const data = parsed.data;
    await sql(
      `update releases set
        title = $1, release_type = $2, artist_name = $3, release_date = $4, genres = $5,
        bpm = $6, mood = $7, description = $8, marketing_notes = $9, campaign_status = $10,
        spotify_url = $11, youtube_url = $12, streaming_links = $13::jsonb, updated_at = now()
       where id = $14 and workspace_id = $15`,
      [
        data.title,
        data.releaseType,
        data.artistName,
        data.releaseDate || null,
        data.genres,
        data.bpm ?? null,
        data.mood,
        data.description,
        data.marketingNotes,
        data.campaignStatus,
        data.spotifyUrl,
        data.youtubeUrl,
        JSON.stringify(data.streamingLinks ?? {}),
        id,
        session.workspaceId,
      ],
    );
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "release.updated",
      summary: `Release updated: ${data.title}.`,
      entityType: "release",
      entityId: id,
    });
    const release = await getRelease(session.workspaceId, id);
    return NextResponse.json({ release });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update release.";
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const existing = await getRelease(session.workspaceId, id);
    if (!existing) return jsonError("Release not found.", 404);

    const assets = await sql<{
      id: string;
      storage_backend: "local" | "supabase";
      storage_key: string;
    }>(
      `select a.id, a.storage_backend, a.storage_key
       from media_assets a
       where a.workspace_id = $1 and (
         a.id = (select artwork_asset_id from releases where id = $2)
         or a.id in (select audio_asset_id from tracks where release_id = $2 and audio_asset_id is not null)
       )`,
      [session.workspaceId, id],
    );

    await sql(`delete from releases where id = $1 and workspace_id = $2`, [id, session.workspaceId]);
    for (const asset of assets) {
      await sql(`delete from media_assets where id = $1 and workspace_id = $2`, [asset.id, session.workspaceId]);
      await deleteObject(asset.storage_backend, asset.storage_key);
    }
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "release.deleted",
      summary: `Release deleted: ${existing.title}.`,
      entityType: "release",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete release.";
    return jsonError(message, 500);
  }
}
