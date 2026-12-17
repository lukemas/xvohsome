import {
  createApprovalRequest,
  createCampaign,
  createContentItem,
  createBrainEntry,
  replaceCampaignTasks,
  updateAiTask,
  updateCampaign,
} from "./phase2";
import type { BrainCategory, ContentPlatform, ContentType } from "./phase2-types";
import {
  upsertCurator,
  upsertCuratorContact,
  upsertOutreachMessage,
  upsertPlaylist,
  upsertPlaylistMatch,
} from "./phase3";
import type { ContactType, VerificationStatus } from "./phase3-types";
import {
  createAnalyticsSnapshot,
  createPublication,
  enqueuePublication,
  storeOAuthToken,
  updatePublicationQueue,
  upsertScheduledPost,
  upsertSocialAccount,
} from "./phase4";
import type { SocialAccountStatus, SocialPlatform } from "./phase4-types";
import { createMarketingReport } from "./phase5";

const PLATFORMS = new Set(["instagram", "tiktok", "youtube", "facebook", "other"]);
const CONTENT_TYPES = new Set(["post", "reel", "story", "short", "video", "carousel", "other"]);
const BRAIN_CATEGORIES = new Set([
  "biography",
  "identity",
  "genre",
  "release",
  "track",
  "visual",
  "brand",
  "communication",
  "campaign",
  "content_example",
  "other",
]);
const CONTACT_TYPES = new Set(["email", "instagram", "website", "form", "other"]);
const VERIFICATION = new Set(["unverified", "verified", "rejected", "unavailable"]);
const SOCIAL_PLATFORMS = new Set(["instagram", "tiktok", "youtube", "facebook"]);
const ACCOUNT_STATUSES = new Set(["disconnected", "pending", "connected", "error", "revoked"]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(String).filter(Boolean).slice(0, 40);
}

function platformOf(value: unknown): ContentPlatform {
  const text = asString(value, "instagram");
  return (PLATFORMS.has(text) ? text : "other") as ContentPlatform;
}

function contentTypeOf(value: unknown): ContentType {
  const text = asString(value, "post");
  return (CONTENT_TYPES.has(text) ? text : "other") as ContentType;
}

/**
 * Persist structured n8n callback output into Phase 2 domain tables.
 * Only writes fields that are present. Never invents publish/success claims.
 */
export async function applyN8nDomainOutput(input: {
  workspaceId: string;
  executionId: string;
  workflowKey: string;
  status: string;
  output?: Record<string, unknown> | null;
  entityType?: string | null;
  entityId?: string | null;
}): Promise<{
  campaignId?: string;
  contentIds: string[];
  approvalIds: string[];
  playlistIds: string[];
  outreachIds: string[];
  publicationIds: string[];
  scheduledPostIds: string[];
  reportIds: string[];
}> {
  const output = input.output ?? {};
  const contentIds: string[] = [];
  const approvalIds: string[] = [];
  const playlistIds: string[] = [];
  const reportIds: string[] = [];
  const outreachIds: string[] = [];
  const publicationIds: string[] = [];
  const scheduledPostIds: string[] = [];
  let campaignId: string | undefined;

  const campaignPayload = asRecord(output.campaign);
  if (campaignPayload) {
    const existingId = asString(campaignPayload.id) || asString(output.campaignId);
    const title =
      asString(campaignPayload.title) ||
      asString(output.title) ||
      `Campaign from ${input.workflowKey}`;
    if (existingId) {
      campaignId = existingId;
      await updateCampaign(input.workspaceId, existingId, {
        title,
        objective: asString(campaignPayload.objective),
        strategySummary: asString(campaignPayload.strategySummary ?? campaignPayload.strategy_summary),
        audience: asString(campaignPayload.audience),
        channels: Array.isArray(campaignPayload.channels) ? campaignPayload.channels : undefined,
        timeline: Array.isArray(campaignPayload.timeline) ? campaignPayload.timeline : undefined,
        contentIdeas: Array.isArray(campaignPayload.contentIdeas ?? campaignPayload.content_ideas)
          ? ((campaignPayload.contentIdeas ?? campaignPayload.content_ideas) as unknown[])
          : undefined,
        postingFrequency: asString(
          campaignPayload.postingFrequency ?? campaignPayload.posting_frequency,
        ),
        experiments: Array.isArray(campaignPayload.experiments)
          ? campaignPayload.experiments
          : undefined,
        approvalStatus: input.status === "pending_approval" ? "pending" : undefined,
        status: input.status === "pending_approval" ? "planning" : "planning",
        sourceExecutionId: input.executionId,
        notes: asString(campaignPayload.notes),
      });
    } else {
      campaignId = await createCampaign({
        workspaceId: input.workspaceId,
        releaseId:
          asString(campaignPayload.releaseId ?? campaignPayload.release_id) ||
          (input.entityType === "release" ? input.entityId : null),
        title,
        objective: asString(campaignPayload.objective),
        status: "planning",
        notes: asString(campaignPayload.notes),
        sourceExecutionId: input.executionId,
      });
      await updateCampaign(input.workspaceId, campaignId, {
        strategySummary: asString(campaignPayload.strategySummary ?? campaignPayload.strategy_summary),
        audience: asString(campaignPayload.audience),
        channels: Array.isArray(campaignPayload.channels) ? campaignPayload.channels : undefined,
        timeline: Array.isArray(campaignPayload.timeline) ? campaignPayload.timeline : undefined,
        contentIdeas: Array.isArray(campaignPayload.contentIdeas ?? campaignPayload.content_ideas)
          ? ((campaignPayload.contentIdeas ?? campaignPayload.content_ideas) as unknown[])
          : undefined,
        postingFrequency: asString(
          campaignPayload.postingFrequency ?? campaignPayload.posting_frequency,
        ),
        experiments: Array.isArray(campaignPayload.experiments)
          ? campaignPayload.experiments
          : undefined,
        approvalStatus: input.status === "pending_approval" || Boolean(campaignPayload.requiresApproval)
          ? "pending"
          : "none",
        sourceExecutionId: input.executionId,
      });
    }

    const tasks = Array.isArray(campaignPayload.tasks) ? campaignPayload.tasks : [];
    if (tasks.length > 0 && campaignId) {
      await replaceCampaignTasks(
        input.workspaceId,
        campaignId,
        tasks
          .map((task) => asRecord(task))
          .filter((task): task is Record<string, unknown> => Boolean(task))
          .map((task) => ({
            title: asString(task.title, "Task"),
            description: asString(task.description),
            status: "todo" as const,
            dueAt: asString(task.dueAt ?? task.due_at) || null,
          })),
      );
    }
  }

  const contentList = Array.isArray(output.contentItems)
    ? output.contentItems
    : Array.isArray(output.content_items)
      ? output.content_items
      : [];
  for (const raw of contentList) {
    const item = asRecord(raw);
    if (!item) continue;
    const id = await createContentItem({
      workspaceId: input.workspaceId,
      campaignId:
        asString(item.campaignId ?? item.campaign_id) ||
        campaignId ||
        (input.entityType === "campaign" ? input.entityId : null),
      releaseId:
        asString(item.releaseId ?? item.release_id) ||
        (input.entityType === "release" ? input.entityId : null),
      platform: platformOf(item.platform),
      contentType: contentTypeOf(item.contentType ?? item.content_type),
      title: asString(item.title),
      caption: asString(item.caption),
      description: asString(item.description),
      hashtags: asStringArray(item.hashtags),
      videoConcept: asString(item.videoConcept ?? item.video_concept),
      visualDirection: asString(item.visualDirection ?? item.visual_direction),
      cta: asString(item.cta),
      suggestedAudioNote: asString(item.suggestedAudioNote ?? item.suggested_audio_note),
      recommendedPublishAt:
        asString(item.recommendedPublishAt ?? item.recommended_publish_at) || null,
      status:
        input.status === "pending_approval" || asString(item.status) === "pending_approval"
          ? "pending_approval"
          : "draft",
      sourceExecutionId: input.executionId,
      payload: item,
    });
    contentIds.push(id);
  }

  const approvalPayload = asRecord(output.approval);
  const needsApproval =
    input.status === "pending_approval" ||
    Boolean(approvalPayload) ||
    (campaignId && asString(output.requireApproval) === "true");

  if (needsApproval) {
    const entityType =
      asString(approvalPayload?.entityType ?? approvalPayload?.entity_type) ||
      (contentIds[0] ? "content_item" : campaignId ? "campaign" : input.entityType || "automation_execution");
    const entityId =
      asString(approvalPayload?.entityId ?? approvalPayload?.entity_id) ||
      contentIds[0] ||
      campaignId ||
      input.entityId ||
      input.executionId;
    const approvalId = await createApprovalRequest({
      workspaceId: input.workspaceId,
      entityType,
      entityId,
      title:
        asString(approvalPayload?.title) ||
        (campaignId
          ? `Review campaign strategy`
          : contentIds.length
            ? `Review generated content (${contentIds.length})`
            : `Review ${input.workflowKey}`),
      summary:
        asString(approvalPayload?.summary) ||
        asString(output.summary) ||
        `Workflow ${input.workflowKey} requested human review.`,
      requestedByExecutionId: input.executionId,
    });
    approvalIds.push(approvalId);
    if (campaignId) {
      await updateCampaign(input.workspaceId, campaignId, { approvalStatus: "pending" });
    }
  }

  const brainList = Array.isArray(output.brainEntries)
    ? output.brainEntries
    : Array.isArray(output.brain_entries)
      ? output.brain_entries
      : [];
  for (const raw of brainList) {
    const entry = asRecord(raw);
    if (!entry) continue;
    const title = asString(entry.title);
    if (!title) continue;
    const categoryRaw = asString(entry.category, "other");
    await createBrainEntry({
      workspaceId: input.workspaceId,
      category: (BRAIN_CATEGORIES.has(categoryRaw) ? categoryRaw : "other") as BrainCategory,
      title,
      body: asString(entry.body),
      tags: asStringArray(entry.tags),
      sourceEntityType: "automation_execution",
      sourceEntityId: input.executionId,
    });
  }

  const playlistList = Array.isArray(output.playlists)
    ? output.playlists
    : Array.isArray(output.playlist)
      ? [output.playlist]
      : [];
  for (const raw of playlistList) {
    const item = asRecord(raw);
    if (!item) continue;
    const name = asString(item.name);
    if (!name) continue;
    const playlistId = await upsertPlaylist({
      workspaceId: input.workspaceId,
      name,
      spotifyId: asString(item.spotifyId ?? item.spotify_id) || null,
      spotifyUrl: asString(item.spotifyUrl ?? item.spotify_url),
      description: asString(item.description),
      ownerUsername: asString(item.ownerUsername ?? item.owner_username),
      ownerProfileUrl: asString(item.ownerProfileUrl ?? item.owner_profile_url),
      followers:
        typeof item.followers === "number"
          ? item.followers
          : Number.isFinite(Number(item.followers))
            ? Number(item.followers)
            : null,
      trackCount:
        typeof item.trackCount === "number"
          ? item.trackCount
          : typeof item.track_count === "number"
            ? item.track_count
            : Number.isFinite(Number(item.trackCount ?? item.track_count))
              ? Number(item.trackCount ?? item.track_count)
              : null,
      genres: asStringArray(item.genres),
      discoverySource: asString(item.discoverySource ?? item.discovery_source) || "n8n",
      notes: asString(item.notes),
    });
    playlistIds.push(playlistId);

    const contacts = Array.isArray(item.contacts) ? item.contacts : [];
    let curatorId: string | undefined;
    const ownerUsername = asString(item.ownerUsername ?? item.owner_username);
    if (ownerUsername || asString(item.curatorName ?? item.curator_name)) {
      curatorId = await upsertCurator({
        workspaceId: input.workspaceId,
        name: asString(item.curatorName ?? item.curator_name) || ownerUsername,
        spotifyUsername: ownerUsername,
        profileUrl: asString(item.ownerProfileUrl ?? item.owner_profile_url),
        website: asString(item.website),
        instagram: asString(item.instagram),
        country: asString(item.country),
        specialization: asString(item.specialization),
      });
    }
    for (const contactRaw of contacts) {
      const contact = asRecord(contactRaw);
      if (!contact || !curatorId) continue;
      const contactTypeRaw = asString(contact.contactType ?? contact.contact_type, "email");
      const verificationRaw = asString(
        contact.verificationStatus ?? contact.verification_status,
        "unverified",
      );
      // Never accept invented/guessed emails as verified.
      const verification = (
        VERIFICATION.has(verificationRaw) ? verificationRaw : "unverified"
      ) as VerificationStatus;
      const safeVerification =
        verification === "verified" &&
        !asString(contact.sourceUrl ?? contact.source_url) &&
        !asString(contact.discoveryMethod ?? contact.discovery_method)
          ? "unverified"
          : verification;
      await upsertCuratorContact({
        workspaceId: input.workspaceId,
        curatorId,
        playlistId,
        contactType: (CONTACT_TYPES.has(contactTypeRaw) ? contactTypeRaw : "other") as ContactType,
        value: asString(contact.value),
        sourceUrl: asString(contact.sourceUrl ?? contact.source_url),
        discoveryMethod:
          asString(contact.discoveryMethod ?? contact.discovery_method) ||
          "spotify_playlist_description",
        verificationStatus: safeVerification,
        rawExcerpt: asString(contact.rawExcerpt ?? contact.raw_excerpt),
        sourceType: asString(contact.sourceType ?? contact.source_type),
      });
    }
  }

  const matchList = Array.isArray(output.matches)
    ? output.matches
    : Array.isArray(output.playlistMatches)
      ? output.playlistMatches
      : [];
  for (const raw of matchList) {
    const item = asRecord(raw);
    if (!item) continue;
    const playlistId = asString(item.playlistId ?? item.playlist_id);
    const releaseId =
      asString(item.releaseId ?? item.release_id) ||
      (input.entityType === "release" ? asString(input.entityId) : "");
    if (!playlistId || !releaseId) continue;
    const score = Number(item.score ?? item.effectiveScore ?? 0);
    if (!Number.isFinite(score)) continue;
    await upsertPlaylistMatch({
      workspaceId: input.workspaceId,
      playlistId,
      releaseId,
      score,
      scoreBreakdown: asRecord(item.scoreBreakdown ?? item.score_breakdown) ?? undefined,
      manualAdjustment: Number(item.manualAdjustment ?? item.manual_adjustment ?? 0) || 0,
      notes: asString(item.notes),
      sourceExecutionId: input.executionId,
    });
  }

  const curatorList = Array.isArray(output.curators) ? output.curators : [];
  for (const raw of curatorList) {
    const item = asRecord(raw);
    if (!item) continue;
    const curatorId = await upsertCurator({
      workspaceId: input.workspaceId,
      name: asString(item.name),
      spotifyUsername: asString(item.spotifyUsername ?? item.spotify_username),
      profileUrl: asString(item.profileUrl ?? item.profile_url),
      website: asString(item.website),
      instagram: asString(item.instagram),
      country: asString(item.country),
      specialization: asString(item.specialization),
      notes: asString(item.notes),
    });
    const contacts = Array.isArray(item.contacts) ? item.contacts : [];
    for (const contactRaw of contacts) {
      const contact = asRecord(contactRaw);
      if (!contact) continue;
      const contactTypeRaw = asString(contact.contactType ?? contact.contact_type, "email");
      const verificationRaw = asString(
        contact.verificationStatus ?? contact.verification_status,
        "unverified",
      );
      const verification = (
        VERIFICATION.has(verificationRaw) ? verificationRaw : "unverified"
      ) as VerificationStatus;
      await upsertCuratorContact({
        workspaceId: input.workspaceId,
        curatorId,
        playlistId: asString(contact.playlistId ?? contact.playlist_id) || null,
        contactType: (CONTACT_TYPES.has(contactTypeRaw) ? contactTypeRaw : "other") as ContactType,
        value: asString(contact.value),
        sourceUrl: asString(contact.sourceUrl ?? contact.source_url),
        discoveryMethod: asString(contact.discoveryMethod ?? contact.discovery_method),
        verificationStatus: verification === "verified" && !asString(contact.sourceUrl ?? contact.source_url)
          ? "unverified"
          : verification,
        rawExcerpt: asString(contact.rawExcerpt ?? contact.raw_excerpt),
      });
    }
  }

  const outreachList = Array.isArray(output.outreachMessages)
    ? output.outreachMessages
    : Array.isArray(output.outreach_messages)
      ? output.outreach_messages
      : [];
  for (const raw of outreachList) {
    const item = asRecord(raw);
    if (!item) continue;
    const result = await upsertOutreachMessage({
      workspaceId: input.workspaceId,
      outreachCampaignId: asString(item.outreachCampaignId ?? item.outreach_campaign_id) || null,
      releaseId:
        asString(item.releaseId ?? item.release_id) ||
        (input.entityType === "release" ? input.entityId : null),
      playlistId: asString(item.playlistId ?? item.playlist_id) || null,
      curatorId: asString(item.curatorId ?? item.curator_id) || null,
      contactId: asString(item.contactId ?? item.contact_id) || null,
      status: (asString(item.status, "draft_prepared") as never) || "draft_prepared",
      subject: asString(item.subject),
      body: asString(item.body),
      submissionInstructions: asString(
        item.submissionInstructions ?? item.submission_instructions,
      ),
      notes: asString(item.notes),
      sourceExecutionId: input.executionId,
    });
    outreachIds.push(result.id);
  }

  if (outreachIds.length > 0 && (input.status === "pending_approval" || Boolean(asRecord(output.approval)))) {
    const approvalId = await createApprovalRequest({
      workspaceId: input.workspaceId,
      entityType: "outreach_message",
      entityId: outreachIds[0],
      title: `Review outreach draft${outreachIds.length > 1 ? `s (${outreachIds.length})` : ""}`,
      summary: asString(output.summary) || "Outreach message prepared for approval. Nothing was sent.",
      requestedByExecutionId: input.executionId,
    });
    approvalIds.push(approvalId);
  }

  const accountList = Array.isArray(output.socialAccounts)
    ? output.socialAccounts
    : Array.isArray(output.social_accounts)
      ? output.social_accounts
      : [];
  for (const raw of accountList) {
    const item = asRecord(raw);
    if (!item) continue;
    const platformRaw = asString(item.platform);
    if (!SOCIAL_PLATFORMS.has(platformRaw)) continue;
    const statusRaw = asString(item.status, "pending");
    // Never mark connected without an external account id from the provider.
    let status = (ACCOUNT_STATUSES.has(statusRaw) ? statusRaw : "pending") as SocialAccountStatus;
    const externalId = asString(item.externalAccountId ?? item.external_account_id);
    if (status === "connected" && !externalId) status = "pending";
    const accountId = await upsertSocialAccount({
      workspaceId: input.workspaceId,
      platform: platformRaw as SocialPlatform,
      accountName: asString(item.accountName ?? item.account_name),
      externalAccountId: externalId,
      profileUrl: asString(item.profileUrl ?? item.profile_url),
      status,
      scopes: asStringArray(item.scopes),
      lastError: asString(item.lastError ?? item.last_error),
      metadata: item,
    });
    const accessToken = asString(item.accessToken ?? item.access_token);
    if (accessToken) {
      await storeOAuthToken({
        workspaceId: input.workspaceId,
        socialAccountId: accountId,
        tokenKind: "access",
        token: accessToken,
        expiresAt: asString(item.expiresAt ?? item.expires_at) || null,
      });
    }
    const refreshToken = asString(item.refreshToken ?? item.refresh_token);
    if (refreshToken) {
      await storeOAuthToken({
        workspaceId: input.workspaceId,
        socialAccountId: accountId,
        tokenKind: "refresh",
        token: refreshToken,
      });
    }
  }

  const scheduledList = Array.isArray(output.scheduledPosts)
    ? output.scheduledPosts
    : Array.isArray(output.scheduled_posts)
      ? output.scheduled_posts
      : [];
  for (const raw of scheduledList) {
    const item = asRecord(raw);
    if (!item) continue;
    const platform = asString(item.platform, "other");
    const id = await upsertScheduledPost({
      workspaceId: input.workspaceId,
      id: asString(item.id) || undefined,
      socialAccountId: asString(item.socialAccountId ?? item.social_account_id) || null,
      contentItemId: asString(item.contentItemId ?? item.content_item_id) || null,
      platform,
      title: asString(item.title),
      caption: asString(item.caption),
      status: (asString(item.status, "scheduled") as never) || "scheduled",
      scheduledFor: asString(item.scheduledFor ?? item.scheduled_for) || null,
      externalPostId: asString(item.externalPostId ?? item.external_post_id),
      externalUrl: asString(item.externalUrl ?? item.external_url),
      errorMessage: asString(item.errorMessage ?? item.error_message),
      sourceExecutionId: input.executionId,
      payload: item,
    });
    scheduledPostIds.push(id);
  }

  const publicationList = Array.isArray(output.publications) ? output.publications : [];
  for (const raw of publicationList) {
    const item = asRecord(raw);
    if (!item) continue;
    const platform = asString(item.platform);
    if (!platform) continue;
    // Only record published when provider ids/urls are present — no fake success.
    const externalPostId = asString(item.externalPostId ?? item.external_post_id);
    const externalUrl = asString(item.externalUrl ?? item.external_url);
    const statusRaw = asString(item.status, externalPostId || externalUrl ? "published" : "failed");
    if (statusRaw === "published" && !externalPostId && !externalUrl) continue;
    const id = await createPublication({
      workspaceId: input.workspaceId,
      socialAccountId: asString(item.socialAccountId ?? item.social_account_id) || null,
      scheduledPostId: asString(item.scheduledPostId ?? item.scheduled_post_id) || null,
      contentItemId: asString(item.contentItemId ?? item.content_item_id) || null,
      platform,
      status: statusRaw === "failed" || statusRaw === "deleted" ? (statusRaw as "failed" | "deleted") : "published",
      externalPostId,
      externalUrl,
      publishedAt: asString(item.publishedAt ?? item.published_at) || undefined,
      metrics: asRecord(item.metrics) ?? {},
      sourceExecutionId: input.executionId,
      rawResponse: item,
      errorMessage: asString(item.errorMessage ?? item.error_message),
    });
    publicationIds.push(id);
    const queueId = asString(item.publicationQueueId ?? item.publication_queue_id);
    if (queueId) {
      await updatePublicationQueue(input.workspaceId, queueId, {
        status: statusRaw === "published" ? "published" : "failed",
        executionId: input.executionId,
        errorMessage: asString(item.errorMessage ?? item.error_message),
      });
    }
  }

  const queueList = Array.isArray(output.queueItems)
    ? output.queueItems
    : Array.isArray(output.publication_queue)
      ? output.publication_queue
      : [];
  for (const raw of queueList) {
    const item = asRecord(raw);
    if (!item) continue;
    await enqueuePublication({
      workspaceId: input.workspaceId,
      platform: asString(item.platform, "other"),
      status: (asString(item.status, "queued") as never) || "queued",
      entityType: asString(item.entityType ?? item.entity_type) || null,
      entityId: asString(item.entityId ?? item.entity_id) || null,
      scheduledFor: asString(item.scheduledFor ?? item.scheduled_for) || null,
      payload: item,
      idempotencyKey: asString(item.idempotencyKey ?? item.idempotency_key) || null,
      executionId: input.executionId,
    });
  }

  const analyticsList = Array.isArray(output.analyticsSnapshots)
    ? output.analyticsSnapshots
    : Array.isArray(output.analytics_snapshots)
      ? output.analytics_snapshots
      : [];
  for (const raw of analyticsList) {
    const item = asRecord(raw);
    if (!item) continue;
    const metrics = asRecord(item.metrics);
    if (!metrics || Object.keys(metrics).length === 0) continue; // never invent metrics
    await createAnalyticsSnapshot({
      workspaceId: input.workspaceId,
      platform: asString(item.platform, "all"),
      periodStart: asString(item.periodStart ?? item.period_start).slice(0, 10),
      periodEnd: asString(item.periodEnd ?? item.period_end).slice(0, 10),
      metrics,
      source: asString(item.source, "n8n"),
      sourceExecutionId: input.executionId,
      notes: asString(item.notes),
    });
  }

  const reportList = Array.isArray(output.marketingReports)
    ? output.marketingReports
    : Array.isArray(output.marketing_reports)
      ? output.marketing_reports
      : output.report
        ? [output.report]
        : [];
  for (const raw of reportList) {
    const item = asRecord(raw);
    if (!item) continue;
    const metrics = asRecord(item.metrics);
    if (!metrics || Object.keys(metrics).length === 0) continue; // never invent report numbers
    const reportTypeRaw = asString(item.reportType ?? item.report_type, "daily");
    const reportType =
      reportTypeRaw === "weekly" || reportTypeRaw === "custom" ? reportTypeRaw : "daily";
    const id = await createMarketingReport({
      workspaceId: input.workspaceId,
      reportType,
      title: asString(item.title, "Marketing report"),
      periodStart: asString(item.periodStart ?? item.period_start) || null,
      periodEnd: asString(item.periodEnd ?? item.period_end) || null,
      summary: asString(item.summary),
      metrics,
      sourceExecutionId: input.executionId,
    });
    reportIds.push(id);
  }

  const aiTaskId = asString(output.aiTaskId ?? output.ai_task_id);
  if (aiTaskId) {
    await updateAiTask(aiTaskId, {
      status:
        input.status === "failed"
          ? "failed"
          : input.status === "completed" || input.status === "pending_approval"
            ? "completed"
            : "running",
      output,
      executionId: input.executionId,
      errorMessage: input.status === "failed" ? asString(output.errorMessage) : "",
    });
  }

  return {
    campaignId,
    contentIds,
    approvalIds,
    playlistIds,
    outreachIds,
    publicationIds,
    scheduledPostIds,
    reportIds,
  };
}
