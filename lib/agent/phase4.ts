import { sql } from "./db";
import { encryptSecret } from "./crypto-secret";
import type {
  AnalyticsSnapshot,
  Publication,
  PublicationQueueItem,
  QueueStatus,
  ScheduledPost,
  ScheduledPostStatus,
  SocialAccount,
  SocialAccountStatus,
  SocialPlatform,
} from "./phase4-types";

function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

function asIsoOrNull(value: unknown): string | null {
  if (!value) return null;
  return asIso(value);
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return [];
}

function mapAccount(row: Record<string, unknown>): SocialAccount {
  return {
    id: String(row.id),
    platform: String(row.platform) as SocialPlatform,
    accountName: String(row.account_name ?? ""),
    externalAccountId: String(row.external_account_id ?? ""),
    profileUrl: String(row.profile_url ?? ""),
    status: String(row.status) as SocialAccountStatus,
    scopes: asStringArray(row.scopes),
    lastSyncedAt: asIsoOrNull(row.last_synced_at),
    lastError: String(row.last_error ?? ""),
    hasToken: Boolean(row.has_token),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  };
}

export async function listSocialAccounts(workspaceId: string): Promise<SocialAccount[]> {
  const rows = await sql(
    `select a.*,
            exists(
              select 1 from oauth_tokens t where t.social_account_id = a.id
            ) as has_token
     from social_accounts a
     where a.workspace_id = $1
     order by a.platform asc, a.updated_at desc`,
    [workspaceId],
  );
  return rows.map(mapAccount);
}

export async function getSocialAccount(
  workspaceId: string,
  accountId: string,
): Promise<SocialAccount | null> {
  const rows = await sql(
    `select a.*,
            exists(
              select 1 from oauth_tokens t where t.social_account_id = a.id
            ) as has_token
     from social_accounts a
     where a.workspace_id = $1 and a.id = $2`,
    [workspaceId, accountId],
  );
  return rows[0] ? mapAccount(rows[0]) : null;
}

export async function upsertSocialAccount(input: {
  workspaceId: string;
  id?: string;
  platform: SocialPlatform;
  accountName?: string;
  externalAccountId?: string;
  profileUrl?: string;
  status?: SocialAccountStatus;
  scopes?: string[];
  lastError?: string;
  metadata?: Record<string, unknown>;
}): Promise<string> {
  if (input.externalAccountId) {
    const existing = await sql(
      `select id from social_accounts
       where workspace_id = $1 and platform = $2 and external_account_id = $3`,
      [input.workspaceId, input.platform, input.externalAccountId],
    );
    if (existing[0]) {
      const id = String(existing[0].id);
      await sql(
        `update social_accounts set
          account_name = coalesce(nullif($3, ''), account_name),
          profile_url = coalesce(nullif($4, ''), profile_url),
          status = coalesce($5, status),
          scopes = coalesce($6, scopes),
          last_error = coalesce($7, last_error),
          metadata = case when $8::text is null then metadata else $8::jsonb end,
          last_synced_at = case when $5 = 'connected' then now() else last_synced_at end,
          updated_at = now()
         where id = $1 and workspace_id = $2`,
        [
          id,
          input.workspaceId,
          input.accountName ?? "",
          input.profileUrl ?? "",
          input.status ?? null,
          input.scopes ?? null,
          input.lastError ?? null,
          input.metadata ? JSON.stringify(input.metadata) : null,
        ],
      );
      return id;
    }
  }

  const id = input.id || crypto.randomUUID();
  await sql(
    `insert into social_accounts (
      id, workspace_id, platform, account_name, external_account_id, profile_url,
      status, scopes, last_error, metadata, last_synced_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)`,
    [
      id,
      input.workspaceId,
      input.platform,
      input.accountName ?? "",
      input.externalAccountId ?? "",
      input.profileUrl ?? "",
      input.status ?? "disconnected",
      input.scopes ?? [],
      input.lastError ?? "",
      JSON.stringify(input.metadata ?? {}),
      input.status === "connected" ? new Date().toISOString() : null,
    ],
  );
  return id;
}

export async function storeOAuthToken(input: {
  workspaceId: string;
  socialAccountId: string;
  tokenKind?: "access" | "refresh" | "page";
  token: string;
  expiresAt?: string | null;
}): Promise<void> {
  const encrypted = encryptSecret(input.token);
  const kind = input.tokenKind ?? "access";
  const existing = await sql(
    `select id from oauth_tokens where social_account_id = $1 and token_kind = $2`,
    [input.socialAccountId, kind],
  );
  if (existing[0]) {
    await sql(
      `update oauth_tokens set
        ciphertext = $3, iv = $4, auth_tag = $5, expires_at = $6, updated_at = now()
       where id = $1 and workspace_id = $2`,
      [
        String(existing[0].id),
        input.workspaceId,
        encrypted.ciphertext,
        encrypted.iv,
        encrypted.authTag,
        input.expiresAt ?? null,
      ],
    );
    return;
  }
  await sql(
    `insert into oauth_tokens (
      id, workspace_id, social_account_id, token_kind, ciphertext, iv, auth_tag, expires_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      crypto.randomUUID(),
      input.workspaceId,
      input.socialAccountId,
      kind,
      encrypted.ciphertext,
      encrypted.iv,
      encrypted.authTag,
      input.expiresAt ?? null,
    ],
  );
}

export async function deleteSocialAccount(workspaceId: string, accountId: string): Promise<void> {
  await sql(`delete from social_accounts where workspace_id = $1 and id = $2`, [
    workspaceId,
    accountId,
  ]);
}

function mapScheduled(row: Record<string, unknown>): ScheduledPost {
  return {
    id: String(row.id),
    socialAccountId: row.social_account_id ? String(row.social_account_id) : null,
    contentItemId: row.content_item_id ? String(row.content_item_id) : null,
    publicationQueueId: row.publication_queue_id ? String(row.publication_queue_id) : null,
    platform: String(row.platform),
    title: String(row.title ?? ""),
    caption: String(row.caption ?? ""),
    status: String(row.status) as ScheduledPostStatus,
    scheduledFor: asIsoOrNull(row.scheduled_for),
    publishedAt: asIsoOrNull(row.published_at),
    externalPostId: String(row.external_post_id ?? ""),
    externalUrl: String(row.external_url ?? ""),
    errorMessage: String(row.error_message ?? ""),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  };
}

export async function listScheduledPosts(
  workspaceId: string,
  filters?: { from?: string; to?: string; status?: ScheduledPostStatus },
): Promise<ScheduledPost[]> {
  const rows = await sql(
    `select * from scheduled_posts
     where workspace_id = $1
       and ($2::timestamptz is null or scheduled_for >= $2::timestamptz)
       and ($3::timestamptz is null or scheduled_for <= $3::timestamptz)
       and ($4::text is null or status = $4)
     order by coalesce(scheduled_for, created_at) asc`,
    [workspaceId, filters?.from ?? null, filters?.to ?? null, filters?.status ?? null],
  );
  return rows.map(mapScheduled);
}

export async function upsertScheduledPost(input: {
  workspaceId: string;
  id?: string;
  socialAccountId?: string | null;
  contentItemId?: string | null;
  publicationQueueId?: string | null;
  platform: string;
  title?: string;
  caption?: string;
  status?: ScheduledPostStatus;
  scheduledFor?: string | null;
  publishedAt?: string | null;
  externalPostId?: string;
  externalUrl?: string;
  errorMessage?: string;
  sourceExecutionId?: string | null;
  payload?: Record<string, unknown>;
}): Promise<string> {
  if (input.id) {
    await sql(
      `update scheduled_posts set
        social_account_id = coalesce($3, social_account_id),
        content_item_id = coalesce($4, content_item_id),
        publication_queue_id = coalesce($5, publication_queue_id),
        title = coalesce($6, title),
        caption = coalesce($7, caption),
        status = coalesce($8, status),
        scheduled_for = case when $9::text = '__clear' then null when $9::text is null then scheduled_for else $9::timestamptz end,
        published_at = coalesce($10::timestamptz, published_at),
        external_post_id = coalesce(nullif($11, ''), external_post_id),
        external_url = coalesce(nullif($12, ''), external_url),
        error_message = coalesce($13, error_message),
        source_execution_id = coalesce($14, source_execution_id),
        payload = case when $15::text is null then payload else $15::jsonb end,
        updated_at = now()
       where workspace_id = $1 and id = $2`,
      [
        input.workspaceId,
        input.id,
        input.socialAccountId ?? null,
        input.contentItemId ?? null,
        input.publicationQueueId ?? null,
        input.title ?? null,
        input.caption ?? null,
        input.status ?? null,
        input.scheduledFor === null ? "__clear" : (input.scheduledFor ?? null),
        input.publishedAt ?? null,
        input.externalPostId ?? "",
        input.externalUrl ?? "",
        input.errorMessage ?? null,
        input.sourceExecutionId ?? null,
        input.payload ? JSON.stringify(input.payload) : null,
      ],
    );
    return input.id;
  }

  const id = crypto.randomUUID();
  await sql(
    `insert into scheduled_posts (
      id, workspace_id, social_account_id, content_item_id, publication_queue_id, platform,
      title, caption, status, scheduled_for, published_at, external_post_id, external_url,
      error_message, source_execution_id, payload
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb)`,
    [
      id,
      input.workspaceId,
      input.socialAccountId ?? null,
      input.contentItemId ?? null,
      input.publicationQueueId ?? null,
      input.platform,
      input.title ?? "",
      input.caption ?? "",
      input.status ?? "draft",
      input.scheduledFor ?? null,
      input.publishedAt ?? null,
      input.externalPostId ?? "",
      input.externalUrl ?? "",
      input.errorMessage ?? "",
      input.sourceExecutionId ?? null,
      JSON.stringify(input.payload ?? {}),
    ],
  );
  return id;
}

export async function createPublication(input: {
  workspaceId: string;
  socialAccountId?: string | null;
  scheduledPostId?: string | null;
  contentItemId?: string | null;
  platform: string;
  status?: "published" | "failed" | "deleted";
  externalPostId?: string;
  externalUrl?: string;
  publishedAt?: string;
  metrics?: Record<string, unknown>;
  sourceExecutionId?: string | null;
  rawResponse?: Record<string, unknown>;
  errorMessage?: string;
}): Promise<string> {
  if (input.externalPostId) {
    const existing = await sql(
      `select id from publications
       where workspace_id = $1 and platform = $2 and external_post_id = $3`,
      [input.workspaceId, input.platform, input.externalPostId],
    );
    if (existing[0]) {
      const id = String(existing[0].id);
      await sql(
        `update publications set
          status = coalesce($3, status),
          external_url = coalesce(nullif($4, ''), external_url),
          metrics = case when $5::text is null then metrics else $5::jsonb end,
          raw_response = case when $6::text is null then raw_response else $6::jsonb end,
          error_message = coalesce($7, error_message),
          source_execution_id = coalesce($8, source_execution_id),
          updated_at = now()
         where id = $1 and workspace_id = $2`,
        [
          id,
          input.workspaceId,
          input.status ?? null,
          input.externalUrl ?? "",
          input.metrics ? JSON.stringify(input.metrics) : null,
          input.rawResponse ? JSON.stringify(input.rawResponse) : null,
          input.errorMessage ?? null,
          input.sourceExecutionId ?? null,
        ],
      );
      return id;
    }
  }

  const id = crypto.randomUUID();
  await sql(
    `insert into publications (
      id, workspace_id, social_account_id, scheduled_post_id, content_item_id, platform, status,
      external_post_id, external_url, published_at, metrics, source_execution_id, raw_response, error_message
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13::jsonb,$14)`,
    [
      id,
      input.workspaceId,
      input.socialAccountId ?? null,
      input.scheduledPostId ?? null,
      input.contentItemId ?? null,
      input.platform,
      input.status ?? "published",
      input.externalPostId ?? "",
      input.externalUrl ?? "",
      input.publishedAt ?? new Date().toISOString(),
      JSON.stringify(input.metrics ?? {}),
      input.sourceExecutionId ?? null,
      JSON.stringify(input.rawResponse ?? {}),
      input.errorMessage ?? "",
    ],
  );
  return id;
}

export async function listPublications(workspaceId: string, limit = 40): Promise<Publication[]> {
  const rows = await sql(
    `select * from publications
     where workspace_id = $1
     order by published_at desc
     limit $2`,
    [workspaceId, limit],
  );
  return rows.map((row) => ({
    id: String(row.id),
    socialAccountId: row.social_account_id ? String(row.social_account_id) : null,
    scheduledPostId: row.scheduled_post_id ? String(row.scheduled_post_id) : null,
    contentItemId: row.content_item_id ? String(row.content_item_id) : null,
    platform: String(row.platform),
    status: String(row.status) as Publication["status"],
    externalPostId: String(row.external_post_id ?? ""),
    externalUrl: String(row.external_url ?? ""),
    publishedAt: asIso(row.published_at),
    metrics: asObject(row.metrics),
    errorMessage: String(row.error_message ?? ""),
  }));
}

export async function enqueuePublication(input: {
  workspaceId: string;
  platform: string;
  status?: QueueStatus;
  entityType?: string | null;
  entityId?: string | null;
  scheduledFor?: string | null;
  payload?: Record<string, unknown>;
  idempotencyKey?: string | null;
  executionId?: string | null;
}): Promise<string> {
  if (input.idempotencyKey) {
    const existing = await sql(
      `select id from publication_queue where workspace_id = $1 and idempotency_key = $2`,
      [input.workspaceId, input.idempotencyKey],
    );
    if (existing[0]) return String(existing[0].id);
  }
  const id = crypto.randomUUID();
  await sql(
    `insert into publication_queue (
      id, workspace_id, platform, status, entity_type, entity_id, execution_id,
      idempotency_key, scheduled_for, payload
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
    [
      id,
      input.workspaceId,
      input.platform,
      input.status ?? "queued",
      input.entityType ?? null,
      input.entityId ?? null,
      input.executionId ?? null,
      input.idempotencyKey ?? null,
      input.scheduledFor ?? null,
      JSON.stringify(input.payload ?? {}),
    ],
  );
  return id;
}

export async function listPublicationQueue(
  workspaceId: string,
  status?: QueueStatus,
): Promise<PublicationQueueItem[]> {
  const rows = await sql(
    `select * from publication_queue
     where workspace_id = $1
       and ($2::text is null or status = $2)
     order by coalesce(scheduled_for, created_at) asc`,
    [workspaceId, status ?? null],
  );
  return rows.map((row) => ({
    id: String(row.id),
    platform: String(row.platform),
    status: String(row.status) as QueueStatus,
    entityType: row.entity_type ? String(row.entity_type) : null,
    entityId: row.entity_id ? String(row.entity_id) : null,
    scheduledFor: asIsoOrNull(row.scheduled_for),
    errorMessage: String(row.error_message ?? ""),
    payload: asObject(row.payload),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  }));
}

export async function updatePublicationQueue(
  workspaceId: string,
  queueId: string,
  patch: {
    status?: QueueStatus;
    executionId?: string | null;
    errorMessage?: string;
    scheduledFor?: string | null;
    payload?: Record<string, unknown>;
  },
): Promise<void> {
  await sql(
    `update publication_queue set
      status = coalesce($3, status),
      execution_id = coalesce($4, execution_id),
      error_message = coalesce($5, error_message),
      scheduled_for = case when $6::text = '__clear' then null when $6::text is null then scheduled_for else $6::timestamptz end,
      payload = case when $7::text is null then payload else $7::jsonb end,
      updated_at = now()
     where workspace_id = $1 and id = $2`,
    [
      workspaceId,
      queueId,
      patch.status ?? null,
      patch.executionId ?? null,
      patch.errorMessage ?? null,
      patch.scheduledFor === null ? "__clear" : (patch.scheduledFor ?? null),
      patch.payload ? JSON.stringify(patch.payload) : null,
    ],
  );
}

export async function createAnalyticsSnapshot(input: {
  workspaceId: string;
  platform?: string;
  periodStart: string;
  periodEnd: string;
  metrics: Record<string, unknown>;
  source?: string;
  sourceExecutionId?: string | null;
  notes?: string;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into analytics_snapshots (
      id, workspace_id, platform, period_start, period_end, metrics, source, source_execution_id, notes
    ) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9)`,
    [
      id,
      input.workspaceId,
      input.platform ?? "all",
      input.periodStart,
      input.periodEnd,
      JSON.stringify(input.metrics),
      input.source ?? "n8n",
      input.sourceExecutionId ?? null,
      input.notes ?? "",
    ],
  );
  return id;
}

export async function listAnalyticsSnapshots(
  workspaceId: string,
  limit = 30,
): Promise<AnalyticsSnapshot[]> {
  const rows = await sql(
    `select * from analytics_snapshots
     where workspace_id = $1
     order by period_end desc, created_at desc
     limit $2`,
    [workspaceId, limit],
  );
  return rows.map((row) => ({
    id: String(row.id),
    platform: String(row.platform),
    periodStart: asIso(row.period_start).slice(0, 10),
    periodEnd: asIso(row.period_end).slice(0, 10),
    metrics: asObject(row.metrics),
    source: String(row.source),
    notes: String(row.notes ?? ""),
    createdAt: asIso(row.created_at),
  }));
}

export async function countSocialPublishing(workspaceId: string): Promise<{
  connectedAccounts: number;
  scheduled: number;
  published: number;
  queueOpen: number;
  analyticsSnapshots: number;
}> {
  const [connected, scheduled, published, queue, analytics] = await Promise.all([
    sql<{ count: string }>(
      `select count(*)::text as count from social_accounts where workspace_id = $1 and status = 'connected'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from scheduled_posts where workspace_id = $1 and status = 'scheduled'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from publications where workspace_id = $1 and status = 'published'`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from publication_queue
       where workspace_id = $1 and status in ('queued', 'approved', 'publishing')`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from analytics_snapshots where workspace_id = $1`,
      [workspaceId],
    ),
  ]);
  return {
    connectedAccounts: Number(connected[0]?.count ?? 0),
    scheduled: Number(scheduled[0]?.count ?? 0),
    published: Number(published[0]?.count ?? 0),
    queueOpen: Number(queue[0]?.count ?? 0),
    analyticsSnapshots: Number(analytics[0]?.count ?? 0),
  };
}

export function platformPublishWorkflow(platform: string): string | null {
  if (platform === "instagram") return "publish_instagram";
  if (platform === "tiktok") return "publish_tiktok";
  if (platform === "youtube") return "publish_youtube";
  return null;
}
