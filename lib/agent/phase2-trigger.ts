import { getProfile, getRelease } from "./queries";
import { createAiTask, createCampaign, ensureBrainSeededFromProfile, listBrainEntries } from "./phase2";

/** Enrich workflow trigger input with release/profile/brain context for n8n. */
export async function buildPhase2TriggerContext(input: {
  workspaceId: string;
  workflowKey: string;
  entityType?: string | null;
  entityId?: string | null;
  payload?: Record<string, unknown>;
}): Promise<{
  input: Record<string, unknown>;
  entityType: string | null;
  entityId: string | null;
  campaignId?: string;
  aiTaskId?: string;
}> {
  await ensureBrainSeededFromProfile(input.workspaceId);
  const base = { ...(input.payload ?? {}) };
  let entityType = input.entityType ?? null;
  let entityId = input.entityId ?? null;
  let campaignId = typeof base.campaignId === "string" ? base.campaignId : undefined;
  let aiTaskId: string | undefined;

  const profile = await getProfile(input.workspaceId);
  if (profile) {
    base.artistProfile = {
      artistName: profile.artistName,
      genres: profile.genres,
      aesthetics: profile.aesthetics,
      influences: profile.influences,
      visualIdentity: profile.visualIdentity,
      communicationStyle: profile.communicationStyle,
      biography: profile.biography,
      brandGuidelines: profile.brandGuidelines,
    };
  }

  const brain = await listBrainEntries(input.workspaceId);
  base.artistBrain = brain.slice(0, 40).map((entry) => ({
    category: entry.category,
    title: entry.title,
    body: entry.body,
    tags: entry.tags,
  }));

  const releaseId =
    (typeof base.releaseId === "string" && base.releaseId) ||
    (entityType === "release" ? entityId : null);

  if (releaseId) {
    const release = await getRelease(input.workspaceId, releaseId);
    if (release) {
      base.release = {
        id: release.id,
        title: release.title,
        releaseType: release.releaseType,
        artistName: release.artistName,
        releaseDate: release.releaseDate,
        genres: release.genres,
        bpm: release.bpm,
        mood: release.mood,
        description: release.description,
        marketingNotes: release.marketingNotes,
        spotifyUrl: release.spotifyUrl,
        youtubeUrl: release.youtubeUrl,
        tracks: release.tracks.map((track) => ({
          position: track.position,
          title: track.title,
          bpm: track.bpm,
          mood: track.mood,
        })),
      };
      entityType = entityType || "release";
      entityId = entityId || release.id;
    }
  }

  if (input.workflowKey === "release_campaign_trigger" && releaseId && !campaignId) {
    const release = base.release as { title?: string } | undefined;
    campaignId = await createCampaign({
      workspaceId: input.workspaceId,
      releaseId,
      title: `${release?.title || "Release"} campaign`,
      objective: "Generate and execute a release marketing campaign.",
      status: "planning",
      notes: "Created by release_campaign_trigger.",
    });
    base.campaignId = campaignId;
    entityType = "campaign";
    entityId = campaignId;
  }

  const aiWorkflows = new Set([
    "ai_marketing_strategy",
    "generate_social_content",
    "release_campaign_trigger",
    "spotify_playlist_discovery",
    "playlist_description_extraction",
    "curator_contact_research",
    "playlist_match_scoring",
    "curator_outreach_preparation",
    "export_playlist_database_xlsx",
    "schedule_social_publication",
    "publish_instagram",
    "publish_tiktok",
    "publish_youtube",
    "collect_social_analytics",
    "daily_marketing_report",
    "scheduled_campaign_execution",
    "approval_notifications",
    "status_synchronization",
    "scheduled_follow_ups",
  ]);
  if (aiWorkflows.has(input.workflowKey)) {
    aiTaskId = await createAiTask({
      workspaceId: input.workspaceId,
      taskType: input.workflowKey,
      status: "queued",
      entityType,
      entityId,
      payload: base,
    });
    base.aiTaskId = aiTaskId;
  }

  if (input.workflowKey === "generate_social_content" && campaignId) {
    base.campaignId = campaignId;
    entityType = entityType || "campaign";
    entityId = entityId || campaignId;
  }

  return { input: base, entityType, entityId, campaignId, aiTaskId };
}
