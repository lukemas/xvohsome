import { sql } from "./db";
import type {
  CuratorContact,
  CuratorSummary,
  OutreachCampaign,
  OutreachCampaignStatus,
  OutreachMessage,
  OutreachStatus,
  PlaylistMatch,
  PlaylistSummary,
  VerificationStatus,
  ContactType,
} from "./phase3-types";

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

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapPlaylist(row: Record<string, unknown>): PlaylistSummary {
  return {
    id: String(row.id),
    name: String(row.name),
    spotifyId: row.spotify_id ? String(row.spotify_id) : null,
    spotifyUrl: String(row.spotify_url ?? ""),
    description: String(row.description ?? ""),
    ownerUsername: String(row.owner_username ?? ""),
    ownerProfileUrl: String(row.owner_profile_url ?? ""),
    followers: asNumberOrNull(row.followers),
    trackCount: asNumberOrNull(row.track_count),
    genres: asStringArray(row.genres),
    discoverySource: String(row.discovery_source ?? ""),
    lastCheckedAt: asIsoOrNull(row.last_checked_at),
    matchCount: Number(row.match_count ?? 0),
    contactCount: Number(row.contact_count ?? 0),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  };
}

export async function listPlaylists(workspaceId: string): Promise<PlaylistSummary[]> {
  const rows = await sql(
    `select p.*,
            (select count(*)::int from playlist_matches m where m.playlist_id = p.id) as match_count,
            (select count(*)::int from curator_contacts c where c.playlist_id = p.id) as contact_count
     from playlists p
     where p.workspace_id = $1
     order by p.updated_at desc`,
    [workspaceId],
  );
  return rows.map(mapPlaylist);
}

export async function getPlaylist(workspaceId: string, playlistId: string): Promise<PlaylistSummary | null> {
  const rows = await sql(
    `select p.*,
            (select count(*)::int from playlist_matches m where m.playlist_id = p.id) as match_count,
            (select count(*)::int from curator_contacts c where c.playlist_id = p.id) as contact_count
     from playlists p
     where p.workspace_id = $1 and p.id = $2`,
    [workspaceId, playlistId],
  );
  return rows[0] ? mapPlaylist(rows[0]) : null;
}

export async function upsertPlaylist(input: {
  workspaceId: string;
  id?: string;
  name: string;
  spotifyId?: string | null;
  spotifyUrl?: string;
  description?: string;
  ownerUsername?: string;
  ownerProfileUrl?: string;
  followers?: number | null;
  trackCount?: number | null;
  genres?: string[];
  discoverySource?: string;
  notes?: string;
  lastCheckedAt?: string | null;
}): Promise<string> {
  if (input.spotifyId) {
    const existing = await sql(
      `select id from playlists where workspace_id = $1 and spotify_id = $2`,
      [input.workspaceId, input.spotifyId],
    );
    if (existing[0]) {
      const id = String(existing[0].id);
      await sql(
        `update playlists set
          name = $3,
          spotify_url = coalesce(nullif($4, ''), spotify_url),
          description = coalesce($5, description),
          owner_username = coalesce($6, owner_username),
          owner_profile_url = coalesce($7, owner_profile_url),
          followers = coalesce($8, followers),
          track_count = coalesce($9, track_count),
          genres = coalesce($10, genres),
          discovery_source = coalesce(nullif($11, ''), discovery_source),
          notes = coalesce($12, notes),
          last_checked_at = coalesce($13::timestamptz, last_checked_at, now()),
          updated_at = now()
         where id = $1 and workspace_id = $2`,
        [
          id,
          input.workspaceId,
          input.name,
          input.spotifyUrl ?? "",
          input.description ?? null,
          input.ownerUsername ?? null,
          input.ownerProfileUrl ?? null,
          input.followers ?? null,
          input.trackCount ?? null,
          input.genres ?? null,
          input.discoverySource ?? "",
          input.notes ?? null,
          input.lastCheckedAt ?? null,
        ],
      );
      return id;
    }
  }

  const id = input.id || crypto.randomUUID();
  await sql(
    `insert into playlists (
      id, workspace_id, name, spotify_id, spotify_url, description, owner_username, owner_profile_url,
      followers, track_count, genres, discovery_source, notes, last_checked_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      id,
      input.workspaceId,
      input.name,
      input.spotifyId ?? null,
      input.spotifyUrl ?? "",
      input.description ?? "",
      input.ownerUsername ?? "",
      input.ownerProfileUrl ?? "",
      input.followers ?? null,
      input.trackCount ?? null,
      input.genres ?? [],
      input.discoverySource ?? "",
      input.notes ?? "",
      input.lastCheckedAt ?? new Date().toISOString(),
    ],
  );
  return id;
}

export async function deletePlaylist(workspaceId: string, playlistId: string): Promise<void> {
  await sql(`delete from playlists where workspace_id = $1 and id = $2`, [workspaceId, playlistId]);
}

export async function upsertCurator(input: {
  workspaceId: string;
  id?: string;
  name?: string;
  spotifyUsername?: string;
  profileUrl?: string;
  website?: string;
  instagram?: string;
  country?: string;
  specialization?: string;
  notes?: string;
}): Promise<string> {
  if (input.spotifyUsername) {
    const existing = await sql(
      `select id from curators where workspace_id = $1 and spotify_username = $2`,
      [input.workspaceId, input.spotifyUsername],
    );
    if (existing[0]) {
      const id = String(existing[0].id);
      await sql(
        `update curators set
          name = coalesce(nullif($3, ''), name),
          profile_url = coalesce(nullif($4, ''), profile_url),
          website = coalesce(nullif($5, ''), website),
          instagram = coalesce(nullif($6, ''), instagram),
          country = coalesce(nullif($7, ''), country),
          specialization = coalesce(nullif($8, ''), specialization),
          notes = coalesce($9, notes),
          updated_at = now()
         where id = $1 and workspace_id = $2`,
        [
          id,
          input.workspaceId,
          input.name ?? "",
          input.profileUrl ?? "",
          input.website ?? "",
          input.instagram ?? "",
          input.country ?? "",
          input.specialization ?? "",
          input.notes ?? null,
        ],
      );
      return id;
    }
  }

  const id = input.id || crypto.randomUUID();
  await sql(
    `insert into curators (
      id, workspace_id, name, spotify_username, profile_url, website, instagram, country, specialization, notes
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      input.workspaceId,
      input.name ?? "",
      input.spotifyUsername ?? "",
      input.profileUrl ?? "",
      input.website ?? "",
      input.instagram ?? "",
      input.country ?? "",
      input.specialization ?? "",
      input.notes ?? "",
    ],
  );
  return id;
}

export async function listCurators(workspaceId: string): Promise<CuratorSummary[]> {
  const rows = await sql(
    `select c.*,
            (select count(*)::int from curator_contacts cc where cc.curator_id = c.id) as contact_count
     from curators c
     where c.workspace_id = $1
     order by c.updated_at desc`,
    [workspaceId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    spotifyUsername: String(row.spotify_username ?? ""),
    profileUrl: String(row.profile_url ?? ""),
    website: String(row.website ?? ""),
    instagram: String(row.instagram ?? ""),
    country: String(row.country ?? ""),
    specialization: String(row.specialization ?? ""),
    contactCount: Number(row.contact_count ?? 0),
    updatedAt: asIso(row.updated_at),
  }));
}

export async function getCurator(workspaceId: string, curatorId: string): Promise<CuratorSummary | null> {
  const rows = await sql(
    `select c.*,
            (select count(*)::int from curator_contacts cc where cc.curator_id = c.id) as contact_count
     from curators c
     where c.workspace_id = $1 and c.id = $2`,
    [workspaceId, curatorId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    spotifyUsername: String(row.spotify_username ?? ""),
    profileUrl: String(row.profile_url ?? ""),
    website: String(row.website ?? ""),
    instagram: String(row.instagram ?? ""),
    country: String(row.country ?? ""),
    specialization: String(row.specialization ?? ""),
    contactCount: Number(row.contact_count ?? 0),
    updatedAt: asIso(row.updated_at),
  };
}

/** Never store invented emails as verified. Reject empty values. */
export async function upsertCuratorContact(input: {
  workspaceId: string;
  curatorId: string;
  playlistId?: string | null;
  contactType: ContactType;
  value: string;
  sourceUrl?: string;
  discoveryMethod?: string;
  verificationStatus?: VerificationStatus;
  notes?: string;
  rawExcerpt?: string;
  sourceType?: string;
}): Promise<string | null> {
  const value = input.value.trim();
  if (!value) return null;
  if (input.verificationStatus === "verified" && !input.sourceUrl && !input.discoveryMethod) {
    // Verified requires an explicit source trail.
    throw new Error("Verified contacts require a source URL or discovery method.");
  }

  const existing = await sql(
    `select id from curator_contacts
     where workspace_id = $1 and curator_id = $2 and contact_type = $3 and value = $4`,
    [input.workspaceId, input.curatorId, input.contactType, value],
  );

  let contactId: string;
  if (existing[0]) {
    contactId = String(existing[0].id);
    await sql(
      `update curator_contacts set
        playlist_id = coalesce($3, playlist_id),
        source_url = coalesce(nullif($4, ''), source_url),
        discovery_method = coalesce(nullif($5, ''), discovery_method),
        verification_status = coalesce($6, verification_status),
        notes = coalesce($7, notes),
        last_verified_at = case when $6 = 'verified' then now() else last_verified_at end,
        updated_at = now()
       where id = $1 and workspace_id = $2`,
      [
        contactId,
        input.workspaceId,
        input.playlistId ?? null,
        input.sourceUrl ?? "",
        input.discoveryMethod ?? "",
        input.verificationStatus ?? null,
        input.notes ?? null,
      ],
    );
  } else {
    contactId = crypto.randomUUID();
    await sql(
      `insert into curator_contacts (
        id, workspace_id, curator_id, playlist_id, contact_type, value, source_url,
        discovery_method, verification_status, notes, last_verified_at
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        contactId,
        input.workspaceId,
        input.curatorId,
        input.playlistId ?? null,
        input.contactType,
        value,
        input.sourceUrl ?? "",
        input.discoveryMethod ?? "",
        input.verificationStatus ?? "unverified",
        input.notes ?? "",
        input.verificationStatus === "verified" ? new Date().toISOString() : null,
      ],
    );
  }

  if (input.rawExcerpt || input.sourceUrl) {
    await sql(
      `insert into contact_sources (
        id, workspace_id, contact_id, source_type, source_url, raw_excerpt
      ) values ($1,$2,$3,$4,$5,$6)`,
      [
        crypto.randomUUID(),
        input.workspaceId,
        contactId,
        input.sourceType || input.discoveryMethod || "research",
        input.sourceUrl ?? "",
        input.rawExcerpt ?? "",
      ],
    );
  }

  return contactId;
}

export async function listCuratorContacts(
  workspaceId: string,
  filters?: { curatorId?: string; playlistId?: string },
): Promise<CuratorContact[]> {
  const rows = await sql(
    `select cc.*, c.name as curator_name
     from curator_contacts cc
     join curators c on c.id = cc.curator_id
     where cc.workspace_id = $1
       and ($2::uuid is null or cc.curator_id = $2)
       and ($3::uuid is null or cc.playlist_id = $3)
     order by cc.updated_at desc`,
    [workspaceId, filters?.curatorId ?? null, filters?.playlistId ?? null],
  );
  return rows.map((row) => ({
    id: String(row.id),
    curatorId: String(row.curator_id),
    curatorName: String(row.curator_name ?? ""),
    playlistId: row.playlist_id ? String(row.playlist_id) : null,
    contactType: String(row.contact_type) as ContactType,
    value: String(row.value),
    sourceUrl: String(row.source_url ?? ""),
    discoveryMethod: String(row.discovery_method ?? ""),
    verificationStatus: String(row.verification_status) as VerificationStatus,
    lastVerifiedAt: asIsoOrNull(row.last_verified_at),
    notes: String(row.notes ?? ""),
    updatedAt: asIso(row.updated_at),
  }));
}

export async function upsertPlaylistMatch(input: {
  workspaceId: string;
  playlistId: string;
  releaseId: string;
  score: number;
  scoreBreakdown?: Record<string, unknown>;
  manualAdjustment?: number;
  notes?: string;
  sourceExecutionId?: string | null;
}): Promise<string> {
  const score = Math.max(0, Math.min(100, input.score));
  const adjustment = input.manualAdjustment ?? 0;
  const effective = Math.max(0, Math.min(100, score + adjustment));
  const existing = await sql(
    `select id from playlist_matches
     where workspace_id = $1 and playlist_id = $2 and release_id = $3`,
    [input.workspaceId, input.playlistId, input.releaseId],
  );
  if (existing[0]) {
    const id = String(existing[0].id);
    await sql(
      `update playlist_matches set
        score = $4,
        score_breakdown = coalesce($5::jsonb, score_breakdown),
        manual_adjustment = $6,
        effective_score = $7,
        notes = coalesce($8, notes),
        source_execution_id = coalesce($9, source_execution_id),
        updated_at = now()
       where id = $1 and workspace_id = $2`,
      [
        id,
        input.workspaceId,
        input.playlistId,
        score,
        input.scoreBreakdown ? JSON.stringify(input.scoreBreakdown) : null,
        adjustment,
        effective,
        input.notes ?? null,
        input.sourceExecutionId ?? null,
      ],
    );
    return id;
  }
  const id = crypto.randomUUID();
  await sql(
    `insert into playlist_matches (
      id, workspace_id, playlist_id, release_id, score, score_breakdown,
      manual_adjustment, effective_score, notes, source_execution_id
    ) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10)`,
    [
      id,
      input.workspaceId,
      input.playlistId,
      input.releaseId,
      score,
      JSON.stringify(input.scoreBreakdown ?? {}),
      adjustment,
      effective,
      input.notes ?? "",
      input.sourceExecutionId ?? null,
    ],
  );
  return id;
}

export async function listPlaylistMatches(
  workspaceId: string,
  filters?: { releaseId?: string; playlistId?: string },
): Promise<PlaylistMatch[]> {
  const rows = await sql(
    `select m.*, p.name as playlist_name, r.title as release_title
     from playlist_matches m
     join playlists p on p.id = m.playlist_id
     join releases r on r.id = m.release_id
     where m.workspace_id = $1
       and ($2::uuid is null or m.release_id = $2)
       and ($3::uuid is null or m.playlist_id = $3)
     order by m.effective_score desc, m.updated_at desc`,
    [workspaceId, filters?.releaseId ?? null, filters?.playlistId ?? null],
  );
  return rows.map((row) => ({
    id: String(row.id),
    playlistId: String(row.playlist_id),
    releaseId: String(row.release_id),
    playlistName: String(row.playlist_name),
    releaseTitle: String(row.release_title),
    score: Number(row.score),
    manualAdjustment: Number(row.manual_adjustment ?? 0),
    effectiveScore: Number(row.effective_score),
    scoreBreakdown: asObject(row.score_breakdown),
    notes: String(row.notes ?? ""),
    updatedAt: asIso(row.updated_at),
  }));
}

export async function updatePlaylistMatchAdjustment(
  workspaceId: string,
  matchId: string,
  manualAdjustment: number,
  notes?: string,
): Promise<void> {
  await sql(
    `update playlist_matches set
      manual_adjustment = $3,
      effective_score = greatest(0, least(100, score + $3)),
      notes = coalesce($4, notes),
      updated_at = now()
     where workspace_id = $1 and id = $2`,
    [workspaceId, matchId, manualAdjustment, notes ?? null],
  );
}

export async function createOutreachCampaign(input: {
  workspaceId: string;
  title: string;
  releaseId?: string | null;
  status?: OutreachCampaignStatus;
  notes?: string;
}): Promise<string> {
  const id = crypto.randomUUID();
  await sql(
    `insert into outreach_campaigns (id, workspace_id, release_id, title, status, notes)
     values ($1,$2,$3,$4,$5,$6)`,
    [
      id,
      input.workspaceId,
      input.releaseId ?? null,
      input.title,
      input.status ?? "draft",
      input.notes ?? "",
    ],
  );
  return id;
}

export async function listOutreachCampaigns(workspaceId: string): Promise<OutreachCampaign[]> {
  const rows = await sql(
    `select oc.*,
            r.title as release_title,
            (select count(*)::int from outreach_messages m where m.outreach_campaign_id = oc.id) as message_count
     from outreach_campaigns oc
     left join releases r on r.id = oc.release_id
     where oc.workspace_id = $1
     order by oc.updated_at desc`,
    [workspaceId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    releaseId: row.release_id ? String(row.release_id) : null,
    releaseTitle: row.release_title ? String(row.release_title) : null,
    title: String(row.title),
    status: String(row.status) as OutreachCampaignStatus,
    notes: String(row.notes ?? ""),
    messageCount: Number(row.message_count ?? 0),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  }));
}

export async function upsertOutreachMessage(input: {
  workspaceId: string;
  outreachCampaignId?: string | null;
  releaseId?: string | null;
  playlistId?: string | null;
  curatorId?: string | null;
  contactId?: string | null;
  status?: OutreachStatus;
  subject?: string;
  body?: string;
  submissionInstructions?: string;
  notes?: string;
  sourceExecutionId?: string | null;
}): Promise<{ id: string; reused: boolean }> {
  if (input.contactId && input.releaseId) {
    const existing = await sql(
      `select id from outreach_messages
       where workspace_id = $1 and contact_id = $2 and release_id = $3 and status <> 'cancelled'`,
      [input.workspaceId, input.contactId, input.releaseId],
    );
    if (existing[0]) {
      const id = String(existing[0].id);
      await sql(
        `update outreach_messages set
          outreach_campaign_id = coalesce($3, outreach_campaign_id),
          playlist_id = coalesce($4, playlist_id),
          curator_id = coalesce($5, curator_id),
          status = coalesce($6, status),
          subject = coalesce(nullif($7, ''), subject),
          body = coalesce(nullif($8, ''), body),
          submission_instructions = coalesce(nullif($9, ''), submission_instructions),
          notes = coalesce($10, notes),
          source_execution_id = coalesce($11, source_execution_id),
          updated_at = now()
         where id = $1 and workspace_id = $2`,
        [
          id,
          input.workspaceId,
          input.outreachCampaignId ?? null,
          input.playlistId ?? null,
          input.curatorId ?? null,
          input.status ?? null,
          input.subject ?? "",
          input.body ?? "",
          input.submissionInstructions ?? "",
          input.notes ?? null,
          input.sourceExecutionId ?? null,
        ],
      );
      return { id, reused: true };
    }
  }

  const id = crypto.randomUUID();
  await sql(
    `insert into outreach_messages (
      id, workspace_id, outreach_campaign_id, release_id, playlist_id, curator_id, contact_id,
      status, subject, body, submission_instructions, notes, source_execution_id
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      id,
      input.workspaceId,
      input.outreachCampaignId ?? null,
      input.releaseId ?? null,
      input.playlistId ?? null,
      input.curatorId ?? null,
      input.contactId ?? null,
      input.status ?? "new",
      input.subject ?? "",
      input.body ?? "",
      input.submissionInstructions ?? "",
      input.notes ?? "",
      input.sourceExecutionId ?? null,
    ],
  );
  await sql(
    `insert into outreach_events (id, workspace_id, message_id, event_type, detail)
     values ($1,$2,$3,'created',$4::jsonb)`,
    [crypto.randomUUID(), input.workspaceId, id, JSON.stringify({ status: input.status ?? "new" })],
  );
  return { id, reused: false };
}

export async function listOutreachMessages(
  workspaceId: string,
  filters?: { campaignId?: string; status?: OutreachStatus },
): Promise<OutreachMessage[]> {
  const rows = await sql(
    `select m.*,
            p.name as playlist_name,
            c.name as curator_name,
            cc.value as contact_value
     from outreach_messages m
     left join playlists p on p.id = m.playlist_id
     left join curators c on c.id = m.curator_id
     left join curator_contacts cc on cc.id = m.contact_id
     where m.workspace_id = $1
       and ($2::uuid is null or m.outreach_campaign_id = $2)
       and ($3::text is null or m.status = $3)
     order by m.updated_at desc`,
    [workspaceId, filters?.campaignId ?? null, filters?.status ?? null],
  );
  return rows.map((row) => ({
    id: String(row.id),
    outreachCampaignId: row.outreach_campaign_id ? String(row.outreach_campaign_id) : null,
    releaseId: row.release_id ? String(row.release_id) : null,
    playlistId: row.playlist_id ? String(row.playlist_id) : null,
    curatorId: row.curator_id ? String(row.curator_id) : null,
    contactId: row.contact_id ? String(row.contact_id) : null,
    playlistName: row.playlist_name ? String(row.playlist_name) : null,
    curatorName: row.curator_name ? String(row.curator_name) : null,
    contactValue: row.contact_value ? String(row.contact_value) : null,
    status: String(row.status) as OutreachStatus,
    subject: String(row.subject ?? ""),
    body: String(row.body ?? ""),
    submissionInstructions: String(row.submission_instructions ?? ""),
    notes: String(row.notes ?? ""),
    lastContactAt: asIsoOrNull(row.last_contact_at),
    updatedAt: asIso(row.updated_at),
    createdAt: asIso(row.created_at),
  }));
}

export async function getOutreachMessage(
  workspaceId: string,
  messageId: string,
): Promise<OutreachMessage | null> {
  const rows = await listOutreachMessages(workspaceId);
  return rows.find((row) => row.id === messageId) ?? null;
}

export async function updateOutreachMessage(
  workspaceId: string,
  messageId: string,
  patch: Partial<{
    status: OutreachStatus;
    subject: string;
    body: string;
    submissionInstructions: string;
    notes: string;
  }>,
): Promise<void> {
  await sql(
    `update outreach_messages set
      status = coalesce($3, status),
      subject = coalesce($4, subject),
      body = coalesce($5, body),
      submission_instructions = coalesce($6, submission_instructions),
      notes = coalesce($7, notes),
      last_contact_at = case when $3 in ('sent', 'replied', 'follow_up_required') then now() else last_contact_at end,
      updated_at = now()
     where workspace_id = $1 and id = $2`,
    [
      workspaceId,
      messageId,
      patch.status ?? null,
      patch.subject ?? null,
      patch.body ?? null,
      patch.submissionInstructions ?? null,
      patch.notes ?? null,
    ],
  );
  if (patch.status) {
    await sql(
      `insert into outreach_events (id, workspace_id, message_id, event_type, detail)
       values ($1,$2,$3,'status_changed',$4::jsonb)`,
      [
        crypto.randomUUID(),
        workspaceId,
        messageId,
        JSON.stringify({ status: patch.status }),
      ],
    );
  }
}

export async function countPlaylistDiscovery(workspaceId: string): Promise<{
  playlists: number;
  matches: number;
  contacts: number;
  outreachDrafts: number;
}> {
  const [playlists, matches, contacts, drafts] = await Promise.all([
    sql<{ count: string }>(`select count(*)::text as count from playlists where workspace_id = $1`, [
      workspaceId,
    ]),
    sql<{ count: string }>(
      `select count(*)::text as count from playlist_matches where workspace_id = $1`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from curator_contacts where workspace_id = $1`,
      [workspaceId],
    ),
    sql<{ count: string }>(
      `select count(*)::text as count from outreach_messages
       where workspace_id = $1 and status in ('draft_prepared', 'ready_for_pitching')`,
      [workspaceId],
    ),
  ]);
  return {
    playlists: Number(playlists[0]?.count ?? 0),
    matches: Number(matches[0]?.count ?? 0),
    contacts: Number(contacts[0]?.count ?? 0),
    outreachDrafts: Number(drafts[0]?.count ?? 0),
  };
}
