import { sql } from "./db";
import { getProfile } from "./queries";
import type {
  ApprovalRequest,
  ApprovalStatus,
  BrainCategory,
  BrainEntry,
  CampaignDetail,
  CampaignStatus,
  CampaignSummary,
  CampaignTask,
  ContentItem,
  ContentPlatform,
  ContentStatus,
  ContentType,
} from "./phase2-types";

function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

function asIsoOrNull(value: unknown): string | null {
  if (!value) return null;
  return asIso(value);
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return [];
}

function asJsonArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function mapCampaignSummary(row: Record<string, unknown>): CampaignSummary {
  return {
    id: String(row.id),
    releaseId: row.release_id ? String(row.release_id) : null,
    releaseTitle: row.release_title ? String(row.release_title) : null,
    title: String(row.title),
    objective: String(row.objective ?? ""),
    status: String(row.status) as CampaignStatus,
    approvalStatus: String(row.approval_status) as ApprovalStatus,
    strategySummary: String(row.strategy_summary ?? ""),
    audience: String(row.audience ?? ""),
    postingFrequency: String(row.posting_frequency ?? ""),
    taskCount: Number(row.task_count ?? 0),
    contentCount: Number(row.content_count ?? 0),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  };
}

function mapTask(row: Record<string, unknown>): CampaignTask {
  return {
    id: String(row.id),
    campaignId: String(row.campaign_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    status: String(row.status) as CampaignTask["status"],
    dueAt: asIsoOrNull(row.due_at),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapContent(row: Record<string, unknown>): ContentItem {
  return {
    id: String(row.id),
    campaignId: row.campaign_id ? String(row.campaign_id) : null,
    releaseId: row.release_id ? String(row.release_id) : null,
    platform: String(row.platform) as ContentPlatform,
    contentType: String(row.content_type) as ContentType,
    title: String(row.title ?? ""),
    caption: String(row.caption ?? ""),
    description: String(row.description ?? ""),
    hashtags: asStringArray(row.hashtags),
    videoConcept: String(row.video_concept ?? ""),
    visualDirection: String(row.visual_direction ?? ""),
    cta: String(row.cta ?? ""),
    suggestedAudioNote: String(row.suggested_audio_note ?? ""),
    recommendedPublishAt: asIsoOrNull(row.recommended_publish_at),
    status: String(row.status) as ContentStatus,
    sourceExecutionId: row.source_execution_id ? String(row.source_execution_id) : null,
    payload: asObject(row.payload),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  };
}

function mapApproval(row: Record<string, unknown>): ApprovalRequest {
  return {
    id: String(row.id),
    entityType: String(row.entity_type),
    entityId: row.entity_id ? String(row.entity_id) : null,
    title: String(row.title),
    summary: String(row.summary ?? ""),
    status: String(row.status) as ApprovalRequest["status"],
    requestedByExecutionId: row.requested_by_execution_id
      ? String(row.requested_by_execution_id)
      : null,
    decidedByUserId: row.decided_by_user_id ? String(row.decided_by_user_id) : null,
    decidedAt: asIsoOrNull(row.decided_at),
    notes: String(row.notes ?? ""),
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
  };
}

function mapBrain(row: Record<string, unknown>): BrainEntry {
  return {
    id: String(row.id),
    category: String(row.category) as BrainCategory,
    title: String(row.title),
    body: String(row.body ?? ""),
    sourceEntityType: row.source_entity_type ? String(row.source_entity_type) : null,
    sourceEntityId: row.source_entity_id ? String(row.source_entity_id) : null,
    tags: asStringArray(row.tags),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  };
}

export async function listCampaigns(workspaceId: string): Promise<CampaignSummary[]> {
  const rows = await sql(
    `select c.*,
            r.title as release_title,
            (select count(*)::int from campaign_tasks t where t.campaign_id = c.id) as task_count,
            (select count(*)::int from content_items i where i.campaign_id = c.id) as content_count
     from campaigns c
     left join releases r on r.id = c.release_id
     where c.workspace_id = $1
     order by c.updated_at desc`,
    [workspaceId],
  );
  return rows.map(mapCampaignSummary);
}

export async function listActiveCampaigns(workspaceId: string, limit = 6): Promise<CampaignSummary[]> {
  const rows = await sql(
    `select c.*,
            r.title as release_title,
            (select count(*)::int from campaign_tasks t where t.campaign_id = c.id) as task_count,
            (select count(*)::int from content_items i where i.campaign_id = c.id) as content_count
     from campaigns c
     left join releases r on r.id = c.release_id
     where c.workspace_id = $1 and c.status in ('planning', 'active')
     order by c.updated_at desc
     limit $2`,
    [workspaceId, limit],
  );
  return rows.map(mapCampaignSummary);
}

export async function getCampaign(workspaceId: string, campaignId: string): Promise<CampaignDetail | null> {
  const rows = await sql(
    `select c.*,
            r.title as release_title,
            (select count(*)::int from campaign_tasks t where t.campaign_id = c.id) as task_count,
            (select count(*)::int from content_items i where i.campaign_id = c.id) as content_count
     from campaigns c
     left join releases r on r.id = c.release_id
     where c.workspace_id = $1 and c.id = $2`,
    [workspaceId, campaignId],
  );
  const row = rows[0];
  if (!row) return null;
  const tasks = await sql(
    `select * from campaign_tasks where campaign_id = $1 order by sort_order asc, created_at asc`,
    [campaignId],
  );
  return {
    ...mapCampaignSummary(row),
    channels: asJsonArray(row.channels),
    timeline: asJsonArray(row.timeline),
    contentIdeas: asJsonArray(row.content_ideas),
    experiments: asJsonArray(row.experiments),
    notes: String(row.notes ?? ""),
    sourceExecutionId: row.source_execution_id ? String(row.source_execution_id) : null,
    startedAt: asIsoOrNull(row.started_at),
    endsAt: asIsoOrNull(row.ends_at),
    tasks: tasks.map(mapTask),
  };
}

export async function createCampaign(input: {
  workspaceId: string;
  releaseId?: string | null;
  title: string;
  objective?: string;
  status?: CampaignStatus;
  notes?: string;
  sourceExecutionId?: string | null;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into campaigns (
      id, workspace_id, release_id, title, objective, status, notes, source_execution_id
    ) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      id,
      input.workspaceId,
      input.releaseId ?? null,
      input.title,
      input.objective ?? "",
      input.status ?? "draft",
      input.notes ?? "",
      input.sourceExecutionId ?? null,
    ],
  );
  return id;
}

export async function updateCampaign(
  workspaceId: string,
  campaignId: string,
  patch: {
    title?: string;
    objective?: string;
    status?: CampaignStatus;
    strategySummary?: string;
    audience?: string;
    channels?: unknown[];
    timeline?: unknown[];
    contentIdeas?: unknown[];
    postingFrequency?: string;
    experiments?: unknown[];
    approvalStatus?: ApprovalStatus;
    notes?: string;
    sourceExecutionId?: string | null;
    startedAt?: string | null;
    endsAt?: string | null;
  },
): Promise<void> {
  await sql(
    `update campaigns set
      title = coalesce($3, title),
      objective = coalesce($4, objective),
      status = coalesce($5, status),
      strategy_summary = coalesce($6, strategy_summary),
      audience = coalesce($7, audience),
      channels = case when $8::text is null then channels else $8::jsonb end,
      timeline = case when $9::text is null then timeline else $9::jsonb end,
      content_ideas = case when $10::text is null then content_ideas else $10::jsonb end,
      posting_frequency = coalesce($11, posting_frequency),
      experiments = case when $12::text is null then experiments else $12::jsonb end,
      approval_status = coalesce($13, approval_status),
      notes = coalesce($14, notes),
      source_execution_id = coalesce($15, source_execution_id),
      started_at = case when $16::text = '__clear' then null when $16::text is null then started_at else $16::timestamptz end,
      ends_at = case when $17::text = '__clear' then null when $17::text is null then ends_at else $17::timestamptz end,
      updated_at = now()
     where workspace_id = $1 and id = $2`,
    [
      workspaceId,
      campaignId,
      patch.title ?? null,
      patch.objective ?? null,
      patch.status ?? null,
      patch.strategySummary ?? null,
      patch.audience ?? null,
      patch.channels ? JSON.stringify(patch.channels) : null,
      patch.timeline ? JSON.stringify(patch.timeline) : null,
      patch.contentIdeas ? JSON.stringify(patch.contentIdeas) : null,
      patch.postingFrequency ?? null,
      patch.experiments ? JSON.stringify(patch.experiments) : null,
      patch.approvalStatus ?? null,
      patch.notes ?? null,
      patch.sourceExecutionId ?? null,
      patch.startedAt === null ? "__clear" : (patch.startedAt ?? null),
      patch.endsAt === null ? "__clear" : (patch.endsAt ?? null),
    ],
  );
}

export async function replaceCampaignTasks(
  workspaceId: string,
  campaignId: string,
  tasks: Array<{ title: string; description?: string; status?: CampaignTask["status"]; dueAt?: string | null }>,
): Promise<void> {
  await sql(`delete from campaign_tasks where workspace_id = $1 and campaign_id = $2`, [
    workspaceId,
    campaignId,
  ]);
  for (const [index, task] of tasks.entries()) {
    await sql(
      `insert into campaign_tasks (
        id, workspace_id, campaign_id, title, description, status, due_at, sort_order
      ) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        crypto.randomUUID(),
        workspaceId,
        campaignId,
        task.title,
        task.description ?? "",
        task.status ?? "todo",
        task.dueAt ?? null,
        index,
      ],
    );
  }
}

export async function listContentItems(
  workspaceId: string,
  filters?: { campaignId?: string; status?: ContentStatus },
): Promise<ContentItem[]> {
  const rows = await sql(
    `select * from content_items
     where workspace_id = $1
       and ($2::uuid is null or campaign_id = $2)
       and ($3::text is null or status = $3)
     order by updated_at desc`,
    [workspaceId, filters?.campaignId ?? null, filters?.status ?? null],
  );
  return rows.map(mapContent);
}

export async function getContentItem(workspaceId: string, contentId: string): Promise<ContentItem | null> {
  const rows = await sql(`select * from content_items where workspace_id = $1 and id = $2`, [
    workspaceId,
    contentId,
  ]);
  return rows[0] ? mapContent(rows[0]) : null;
}

export async function createContentItem(input: {
  workspaceId: string;
  campaignId?: string | null;
  releaseId?: string | null;
  platform: ContentPlatform;
  contentType: ContentType;
  title?: string;
  caption?: string;
  description?: string;
  hashtags?: string[];
  videoConcept?: string;
  visualDirection?: string;
  cta?: string;
  suggestedAudioNote?: string;
  recommendedPublishAt?: string | null;
  status?: ContentStatus;
  sourceExecutionId?: string | null;
  payload?: Record<string, unknown>;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into content_items (
      id, workspace_id, campaign_id, release_id, platform, content_type, title, caption,
      description, hashtags, video_concept, visual_direction, cta, suggested_audio_note,
      recommended_publish_at, status, source_execution_id, payload
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb)`,
    [
      id,
      input.workspaceId,
      input.campaignId ?? null,
      input.releaseId ?? null,
      input.platform,
      input.contentType,
      input.title ?? "",
      input.caption ?? "",
      input.description ?? "",
      input.hashtags ?? [],
      input.videoConcept ?? "",
      input.visualDirection ?? "",
      input.cta ?? "",
      input.suggestedAudioNote ?? "",
      input.recommendedPublishAt ?? null,
      input.status ?? "draft",
      input.sourceExecutionId ?? null,
      JSON.stringify(input.payload ?? {}),
    ],
  );
  return id;
}

export async function updateContentItem(
  workspaceId: string,
  contentId: string,
  patch: Partial<{
    title: string;
    caption: string;
    description: string;
    hashtags: string[];
    videoConcept: string;
    visualDirection: string;
    cta: string;
    suggestedAudioNote: string;
    recommendedPublishAt: string | null;
    status: ContentStatus;
    payload: Record<string, unknown>;
  }>,
): Promise<void> {
  await sql(
    `update content_items set
      title = coalesce($3, title),
      caption = coalesce($4, caption),
      description = coalesce($5, description),
      hashtags = coalesce($6, hashtags),
      video_concept = coalesce($7, video_concept),
      visual_direction = coalesce($8, visual_direction),
      cta = coalesce($9, cta),
      suggested_audio_note = coalesce($10, suggested_audio_note),
      recommended_publish_at = case when $11::text = '__clear' then null when $11::text is null then recommended_publish_at else $11::timestamptz end,
      status = coalesce($12, status),
      payload = case when $13::text is null then payload else $13::jsonb end,
      updated_at = now()
     where workspace_id = $1 and id = $2`,
    [
      workspaceId,
      contentId,
      patch.title ?? null,
      patch.caption ?? null,
      patch.description ?? null,
      patch.hashtags ?? null,
      patch.videoConcept ?? null,
      patch.visualDirection ?? null,
      patch.cta ?? null,
      patch.suggestedAudioNote ?? null,
      patch.recommendedPublishAt === null ? "__clear" : (patch.recommendedPublishAt ?? null),
      patch.status ?? null,
      patch.payload ? JSON.stringify(patch.payload) : null,
    ],
  );
}

export async function listApprovals(
  workspaceId: string,
  status?: ApprovalRequest["status"],
): Promise<ApprovalRequest[]> {
  const rows = await sql(
    `select * from approval_requests
     where workspace_id = $1
       and ($2::text is null or status = $2)
     order by created_at desc`,
    [workspaceId, status ?? null],
  );
  return rows.map(mapApproval);
}

export async function getApproval(workspaceId: string, approvalId: string): Promise<ApprovalRequest | null> {
  const rows = await sql(`select * from approval_requests where workspace_id = $1 and id = $2`, [
    workspaceId,
    approvalId,
  ]);
  return rows[0] ? mapApproval(rows[0]) : null;
}

export async function createApprovalRequest(input: {
  workspaceId: string;
  entityType: string;
  entityId?: string | null;
  title: string;
  summary?: string;
  requestedByExecutionId?: string | null;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into approval_requests (
      id, workspace_id, entity_type, entity_id, title, summary, status, requested_by_execution_id
    ) values ($1,$2,$3,$4,$5,$6,'pending',$7)`,
    [
      id,
      input.workspaceId,
      input.entityType,
      input.entityId ?? null,
      input.title,
      input.summary ?? "",
      input.requestedByExecutionId ?? null,
    ],
  );
  return id;
}

export async function decideApproval(input: {
  workspaceId: string;
  approvalId: string;
  decision: "approved" | "rejected";
  userId: string;
  notes?: string;
}): Promise<ApprovalRequest | null> {
  await sql(
    `update approval_requests set
      status = $3,
      decided_by_user_id = $4,
      decided_at = now(),
      notes = coalesce($5, notes),
      updated_at = now()
     where workspace_id = $1 and id = $2 and status = 'pending'`,
    [input.workspaceId, input.approvalId, input.decision, input.userId, input.notes ?? null],
  );
  return getApproval(input.workspaceId, input.approvalId);
}

export async function listBrainEntries(workspaceId: string): Promise<BrainEntry[]> {
  const rows = await sql(
    `select * from artist_brain_entries where workspace_id = $1 order by updated_at desc`,
    [workspaceId],
  );
  return rows.map(mapBrain);
}

export async function createBrainEntry(input: {
  workspaceId: string;
  category: BrainCategory;
  title: string;
  body?: string;
  tags?: string[];
  sourceEntityType?: string | null;
  sourceEntityId?: string | null;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into artist_brain_entries (
      id, workspace_id, category, title, body, tags, source_entity_type, source_entity_id
    ) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      id,
      input.workspaceId,
      input.category,
      input.title,
      input.body ?? "",
      input.tags ?? [],
      input.sourceEntityType ?? null,
      input.sourceEntityId ?? null,
    ],
  );
  return id;
}

export async function updateBrainEntry(
  workspaceId: string,
  entryId: string,
  patch: Partial<{ category: BrainCategory; title: string; body: string; tags: string[] }>,
): Promise<void> {
  await sql(
    `update artist_brain_entries set
      category = coalesce($3, category),
      title = coalesce($4, title),
      body = coalesce($5, body),
      tags = coalesce($6, tags),
      updated_at = now()
     where workspace_id = $1 and id = $2`,
    [
      workspaceId,
      entryId,
      patch.category ?? null,
      patch.title ?? null,
      patch.body ?? null,
      patch.tags ?? null,
    ],
  );
}

export async function deleteBrainEntry(workspaceId: string, entryId: string): Promise<void> {
  await sql(`delete from artist_brain_entries where workspace_id = $1 and id = $2`, [
    workspaceId,
    entryId,
  ]);
}

/** Seed brain from artist profile once if empty. */
export async function ensureBrainSeededFromProfile(workspaceId: string): Promise<void> {
  const existing = await sql<{ count: string }>(
    `select count(*)::text as count from artist_brain_entries where workspace_id = $1`,
    [workspaceId],
  );
  if (Number(existing[0]?.count ?? 0) > 0) return;
  const profile = await getProfile(workspaceId);
  if (!profile) return;

  const seeds: Array<{ category: BrainCategory; title: string; body: string; tags: string[] }> = [
    {
      category: "biography",
      title: "Artist biography",
      body: profile.biography,
      tags: ["profile"],
    },
    {
      category: "identity",
      title: "Musical identity",
      body: `Genres: ${profile.genres.join(", ")}. Aesthetics: ${profile.aesthetics.join(", ")}. Influences: ${profile.influences.join(", ")}.`,
      tags: ["profile", "identity"],
    },
    {
      category: "visual",
      title: "Visual identity",
      body: profile.visualIdentity,
      tags: ["profile", "visual"],
    },
    {
      category: "communication",
      title: "Communication style",
      body: profile.communicationStyle,
      tags: ["profile"],
    },
    {
      category: "brand",
      title: "Brand guidelines",
      body: profile.brandGuidelines,
      tags: ["profile", "brand"],
    },
  ];

  for (const seed of seeds) {
    if (!seed.body.trim()) continue;
    await createBrainEntry({
      workspaceId,
      category: seed.category,
      title: seed.title,
      body: seed.body,
      tags: seed.tags,
      sourceEntityType: "artist_profile",
      sourceEntityId: profile.id,
    });
  }
}

export async function createAiTask(input: {
  workspaceId: string;
  taskType: string;
  status?: string;
  entityType?: string | null;
  entityId?: string | null;
  executionId?: string | null;
  payload?: Record<string, unknown>;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into ai_tasks (
      id, workspace_id, task_type, status, entity_type, entity_id, execution_id, input
    ) values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [
      id,
      input.workspaceId,
      input.taskType,
      input.status ?? "queued",
      input.entityType ?? null,
      input.entityId ?? null,
      input.executionId ?? null,
      JSON.stringify(input.payload ?? {}),
    ],
  );
  return id;
}

export async function updateAiTask(
  taskId: string,
  patch: {
    status?: string;
    output?: Record<string, unknown>;
    errorMessage?: string;
    executionId?: string | null;
  },
): Promise<void> {
  await sql(
    `update ai_tasks set
      status = coalesce($2, status),
      output = case when $3::text is null then output else $3::jsonb end,
      error_message = coalesce($4, error_message),
      execution_id = coalesce($5, execution_id),
      updated_at = now()
     where id = $1`,
    [
      taskId,
      patch.status ?? null,
      patch.output ? JSON.stringify(patch.output) : null,
      patch.errorMessage ?? null,
      patch.executionId ?? null,
    ],
  );
}
