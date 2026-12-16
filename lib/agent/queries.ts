import { sql } from "./db";
import type { ActivityItem, ArtistProfile, ReleaseDetail, ReleaseSummary, Track } from "./types";

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return [];
}

function asDate(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value);
  return text.slice(0, 10);
}

function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

function asNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function getProfile(workspaceId: string): Promise<ArtistProfile | null> {
  const rows = await sql(
    `select * from artist_profiles where workspace_id = $1`,
    [workspaceId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    artistName: String(row.artist_name),
    genres: asStringArray(row.genres),
    aesthetics: asStringArray(row.aesthetics),
    influences: asStringArray(row.influences),
    visualIdentity: String(row.visual_identity ?? ""),
    communicationStyle: String(row.communication_style ?? ""),
    biography: String(row.biography ?? ""),
    brandGuidelines: String(row.brand_guidelines ?? ""),
    updatedAt: asIso(row.updated_at),
  };
}

export async function listReleases(workspaceId: string): Promise<ReleaseSummary[]> {
  const rows = await sql(
    `select r.*,
            (select count(*)::int from tracks t where t.release_id = r.id) as track_count
     from releases r
     where r.workspace_id = $1
     order by r.release_date desc nulls last, r.updated_at desc`,
    [workspaceId],
  );
  return rows.map(mapReleaseSummary);
}

function mapReleaseSummary(row: Record<string, unknown>): ReleaseSummary {
  return {
    id: String(row.id),
    title: String(row.title),
    releaseType: String(row.release_type),
    artistName: String(row.artist_name),
    releaseDate: asDate(row.release_date),
    genres: asStringArray(row.genres),
    bpm: asNumber(row.bpm),
    mood: String(row.mood ?? ""),
    campaignStatus: String(row.campaign_status ?? "draft"),
    artworkAssetId: row.artwork_asset_id ? String(row.artwork_asset_id) : null,
    trackCount: Number(row.track_count ?? 0),
    updatedAt: asIso(row.updated_at),
  };
}

export async function getRelease(workspaceId: string, releaseId: string): Promise<ReleaseDetail | null> {
  const rows = await sql(
    `select r.*,
            (select count(*)::int from tracks t where t.release_id = r.id) as track_count,
            a.original_filename as artwork_filename
     from releases r
     left join media_assets a on a.id = r.artwork_asset_id
     where r.workspace_id = $1 and r.id = $2`,
    [workspaceId, releaseId],
  );
  const row = rows[0];
  if (!row) return null;

  const trackRows = await sql(
    `select t.*, a.original_filename as audio_filename
     from tracks t
     left join media_assets a on a.id = t.audio_asset_id
     where t.release_id = $1
     order by t.position asc`,
    [releaseId],
  );

  const links =
    row.streaming_links && typeof row.streaming_links === "object"
      ? (row.streaming_links as Record<string, string>)
      : {};

  return {
    ...mapReleaseSummary(row),
    description: String(row.description ?? ""),
    marketingNotes: String(row.marketing_notes ?? ""),
    spotifyUrl: String(row.spotify_url ?? ""),
    youtubeUrl: String(row.youtube_url ?? ""),
    streamingLinks: links,
    artworkFilename: row.artwork_filename ? String(row.artwork_filename) : null,
    tracks: trackRows.map(mapTrack),
    createdAt: asIso(row.created_at),
  };
}

function mapTrack(row: Record<string, unknown>): Track {
  return {
    id: String(row.id),
    releaseId: String(row.release_id),
    position: Number(row.position),
    title: String(row.title),
    bpm: asNumber(row.bpm),
    mood: String(row.mood ?? ""),
    durationSeconds: asNumber(row.duration_seconds),
    notes: String(row.notes ?? ""),
    audioAssetId: row.audio_asset_id ? String(row.audio_asset_id) : null,
    audioFilename: row.audio_filename ? String(row.audio_filename) : null,
  };
}

export async function listActivity(workspaceId: string, limit = 20): Promise<ActivityItem[]> {
  const rows = await sql(
    `select id, event_type, summary, entity_type, entity_id, created_at
     from activity_events
     where workspace_id = $1
     order by created_at desc
     limit $2`,
    [workspaceId, limit],
  );
  return rows.map((row) => ({
    id: String(row.id),
    eventType: String(row.event_type),
    summary: String(row.summary),
    entityType: row.entity_type ? String(row.entity_type) : null,
    entityId: row.entity_id ? String(row.entity_id) : null,
    createdAt: asIso(row.created_at),
  }));
}

export async function getMediaAsset(workspaceId: string, assetId: string) {
  const rows = await sql(
    `select * from media_assets where workspace_id = $1 and id = $2`,
    [workspaceId, assetId],
  );
  return rows[0] ?? null;
}
