import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getRelease } from "@/lib/agent/queries";
import { trackSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const release = await getRelease(session.workspaceId, id);
    if (!release) return jsonError("Release not found.", 404);
    const parsed = trackSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const positionRows = await sql<{ next: number }>(
      `select coalesce(max(position), 0) + 1 as next from tracks where release_id = $1`,
      [id],
    );
    const trackId = crypto.randomUUID();
    await sql(
      `insert into tracks (id, release_id, position, title, bpm, mood, duration_seconds, notes)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        trackId,
        id,
        positionRows[0]?.next ?? 1,
        parsed.data.title,
        parsed.data.bpm ?? null,
        parsed.data.mood ?? "",
        parsed.data.durationSeconds ?? null,
        parsed.data.notes ?? "",
      ],
    );
    await sql(`update releases set updated_at = now() where id = $1`, [id]);
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "track.created",
      summary: `Track added to ${release.title}: ${parsed.data.title}.`,
      entityType: "track",
      entityId: trackId,
    });
    const updated = await getRelease(session.workspaceId, id);
    return NextResponse.json({ release: updated }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not add track.";
    return jsonError(message, 500);
  }
}
