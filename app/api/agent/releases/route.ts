import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getProfile, getRelease, listReleases } from "@/lib/agent/queries";
import { releaseSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const releases = await listReleases(session.workspaceId);
    return NextResponse.json({ releases });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list releases.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = releaseSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const data = parsed.data;
    const profile = await getProfile(session.workspaceId);
    const id = crypto.randomUUID();
    await sql(
      `insert into releases (
        id, workspace_id, title, release_type, artist_name, release_date, genres, bpm, mood,
        description, marketing_notes, campaign_status, spotify_url, youtube_url, streaming_links
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb)`,
      [
        id,
        session.workspaceId,
        data.title,
        data.releaseType,
        data.artistName || profile?.artistName || "xvohsome",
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
      ],
    );
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "release.created",
      summary: `Release created: ${data.title}.`,
      entityType: "release",
      entityId: id,
    });
    const release = await getRelease(session.workspaceId, id);
    return NextResponse.json({ release }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create release.";
    return jsonError(message, 500);
  }
}
