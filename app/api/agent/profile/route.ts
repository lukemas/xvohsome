import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getProfile } from "@/lib/agent/queries";
import { profileSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const profile = await getProfile(session.workspaceId);
    if (!profile) return jsonError("Artist profile not found.", 404);
    return NextResponse.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load profile.";
    return jsonError(message, 500);
  }
}

export async function PUT(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = profileSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const data = parsed.data;
    await sql(
      `update artist_profiles set
        artist_name = $1,
        genres = $2,
        aesthetics = $3,
        influences = $4,
        visual_identity = $5,
        communication_style = $6,
        biography = $7,
        brand_guidelines = $8,
        updated_at = now()
       where workspace_id = $9`,
      [
        data.artistName,
        data.genres,
        data.aesthetics,
        data.influences,
        data.visualIdentity,
        data.communicationStyle,
        data.biography,
        data.brandGuidelines,
        session.workspaceId,
      ],
    );
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "profile.updated",
      summary: `Artist profile updated for ${data.artistName}.`,
      entityType: "artist_profile",
    });
    const profile = await getProfile(session.workspaceId);
    return NextResponse.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save profile.";
    return jsonError(message, 500);
  }
}
