-- Phase 1: auth, workspace, artist profile, releases, tracks, media, activity.

create table if not exists users (
  id uuid primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_id_idx on sessions (user_id);
create index if not exists sessions_expires_at_idx on sessions (expires_at);

create table if not exists workspaces (
  id uuid primary key,
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists workspace_members (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null default 'owner',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists artist_profiles (
  id uuid primary key,
  workspace_id uuid not null unique references workspaces(id) on delete cascade,
  artist_name text not null,
  genres text[] not null default '{}',
  aesthetics text[] not null default '{}',
  influences text[] not null default '{}',
  visual_identity text not null default '',
  communication_style text not null default '',
  biography text not null default '',
  brand_guidelines text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists media_assets (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  kind text not null check (kind in ('artwork', 'audio', 'other')),
  original_filename text not null,
  mime_type text not null,
  byte_size bigint not null,
  storage_backend text not null check (storage_backend in ('local', 'supabase')),
  storage_key text not null,
  created_at timestamptz not null default now()
);

create index if not exists media_assets_workspace_id_idx on media_assets (workspace_id);

create table if not exists releases (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null,
  release_type text not null check (release_type in ('single', 'ep', 'lp', 'compilation')),
  artist_name text not null,
  release_date date,
  genres text[] not null default '{}',
  bpm integer,
  mood text not null default '',
  description text not null default '',
  marketing_notes text not null default '',
  campaign_status text not null default 'draft',
  spotify_url text not null default '',
  youtube_url text not null default '',
  streaming_links jsonb not null default '{}'::jsonb,
  artwork_asset_id uuid references media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists releases_workspace_date_idx on releases (workspace_id, release_date);

create table if not exists tracks (
  id uuid primary key,
  release_id uuid not null references releases(id) on delete cascade,
  position integer not null,
  title text not null,
  bpm integer,
  mood text not null default '',
  duration_seconds integer,
  notes text not null default '',
  audio_asset_id uuid references media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (release_id, position)
);

create index if not exists tracks_release_id_idx on tracks (release_id);

create table if not exists activity_events (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  actor_user_id uuid references users(id) on delete set null,
  event_type text not null,
  summary text not null,
  entity_type text,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists activity_events_workspace_created_idx
  on activity_events (workspace_id, created_at desc);
