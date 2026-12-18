import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { createContentItem, getContentItem } from "@/lib/agent/phase2";
import { getProfile, getRelease } from "@/lib/agent/queries";
import { buildSocialPlannerDrafts } from "@/lib/agent/social-planner";
import { plannerGenerateSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;

  try {
    const parsed = plannerGenerateSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));

    const profile = await getProfile(session.workspaceId);
    const trackTitle = parsed.data.trackTitle;
    let releaseId = parsed.data.releaseId;
    let trackId: string | null = null;

    if (!releaseId) {
      if (parsed.data.createRelease === false) {
        return jsonError("releaseId is required when createRelease is false.");
      }
      releaseId = crypto.randomUUID();
      const releaseTitle = parsed.data.releaseTitle?.trim() || trackTitle;
      await sql(
        `insert into releases (
          id, workspace_id, title, release_type, artist_name, release_date, genres, bpm, mood,
          description, marketing_notes, campaign_status, spotify_url, youtube_url, streaming_links
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb)`,
        [
          releaseId,
          session.workspaceId,
          releaseTitle,
          "single",
          profile?.artistName || "xvohsome",
          null,
          profile?.genres ?? [],
          null,
          parsed.data.mood || "",
          `Social planner pack for ${trackTitle}.`,
          "Created from Social Planner.",
          "planning",
          "",
          "",
          JSON.stringify({}),
        ],
      );
      await recordActivity({
        workspaceId: session.workspaceId,
        actorUserId: session.user.id,
        eventType: "release.created",
        summary: `Release created from planner: ${releaseTitle}.`,
        entityType: "release",
        entityId: releaseId,
      });
    }

    const release = await getRelease(session.workspaceId, releaseId);
    if (!release) return jsonError("Release not found.", 404);

    const existingTrack = release.tracks.find(
      (track) => track.title.trim().toLowerCase() === trackTitle.trim().toLowerCase(),
    );
    if (existingTrack) {
      trackId = existingTrack.id;
    } else {
      trackId = crypto.randomUUID();
      const positionRows = await sql<{ next: number }>(
        `select coalesce(max(position), 0) + 1 as next from tracks where release_id = $1`,
        [releaseId],
      );
      await sql(
        `insert into tracks (id, release_id, position, title, bpm, mood, duration_seconds, notes)
         values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          trackId,
          releaseId,
          positionRows[0]?.next ?? 1,
          trackTitle,
          null,
          parsed.data.mood || release.mood || "",
          null,
          "Added from Social Planner.",
        ],
      );
      await sql(`update releases set updated_at = now() where id = $1`, [releaseId]);
    }

    const drafts = buildSocialPlannerDrafts({
      trackTitle,
      artistName: release.artistName || profile?.artistName,
      genres: release.genres.length ? release.genres : profile?.genres,
      mood: parsed.data.mood || release.mood || undefined,
      aesthetics: profile?.aesthetics,
      visualIdentity: profile?.visualIdentity,
      communicationStyle: profile?.communicationStyle,
    });

    const contentIds: string[] = [];
    for (const pack of drafts.platforms) {
      const id = await createContentItem({
        workspaceId: session.workspaceId,
        releaseId,
        platform: pack.platform,
        contentType: pack.contentType,
        title: pack.title,
        caption: pack.caption,
        hashtags: pack.hashtags,
        videoConcept: pack.videoConcept,
        visualDirection: pack.visualDirection,
        cta: pack.cta,
        suggestedAudioNote: pack.suggestedAudioNote,
        status: "draft",
        payload: {
          source: "social_planner",
          trackId,
          coverPrompt: drafts.cover.prompt,
        },
      });
      contentIds.push(id);
    }

    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "planner.generated",
      summary: `Social planner drafts for ${trackTitle} (IG / YT / TikTok).`,
      entityType: "release",
      entityId: releaseId,
    });

    const items = [];
    for (const id of contentIds) {
      const item = await getContentItem(session.workspaceId, id);
      if (item) items.push(item);
    }

    const updatedRelease = await getRelease(session.workspaceId, releaseId);
    return NextResponse.json(
      {
        release: updatedRelease,
        trackId,
        cover: drafts.cover,
        items,
        notes: [
          "Captions and tags are drafts from your artist profile — edit before approval.",
          "Cover and vertical video files still need an image/video model or upload; n8n can fill that when generate_social_content / publish workflows are connected.",
          "Nothing was published. Schedule + Approvals gate live posts.",
        ],
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not generate planner pack.";
    return jsonError(message, 500);
  }
}
