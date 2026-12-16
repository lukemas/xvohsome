-- Increment C / Phase 3: playlist discovery, curators, outreach.
-- Additive only. No invented contacts; verification status is explicit.

create table if not exists playlists (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  spotify_id text,
  spotify_url text not null default '',
  description text not null default '',
  owner_username text not null default '',
  owner_profile_url text not null default '',
  followers integer,
  track_count integer,
  genres text[] not null default '{}',
  discovery_source text not null default '',
  last_checked_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists playlists_workspace_spotify_id_uidx
  on playlists (workspace_id, spotify_id)
  where spotify_id is not null;

create index if not exists playlists_workspace_updated_idx
  on playlists (workspace_id, updated_at desc);

create table if not exists curators (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null default '',
  spotify_username text not null default '',
  profile_url text not null default '',
  website text not null default '',
  instagram text not null default '',
  country text not null default '',
  specialization text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists curators_workspace_spotify_username_uidx
  on curators (workspace_id, spotify_username)
  where spotify_username <> '';

create index if not exists curators_workspace_updated_idx
  on curators (workspace_id, updated_at desc);

create table if not exists curator_contacts (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  curator_id uuid not null references curators(id) on delete cascade,
  playlist_id uuid references playlists(id) on delete set null,
  contact_type text not null default 'email'
    check (contact_type in ('email', 'instagram', 'website', 'form', 'other')),
  value text not null,
  source_url text not null default '',
  discovery_method text not null default '',
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'verified', 'rejected', 'unavailable')),
  last_verified_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists curator_contacts_unique_value_uidx
  on curator_contacts (workspace_id, curator_id, contact_type, value);

create index if not exists curator_contacts_workspace_status_idx
  on curator_contacts (workspace_id, verification_status, updated_at desc);

create table if not exists contact_sources (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  contact_id uuid not null references curator_contacts(id) on delete cascade,
  source_type text not null default 'spotify_playlist_description',
  source_url text not null default '',
  raw_excerpt text not null default '',
  discovered_at timestamptz not null default now()
);

create index if not exists contact_sources_contact_idx
  on contact_sources (contact_id, discovered_at desc);

create table if not exists playlist_matches (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  playlist_id uuid not null references playlists(id) on delete cascade,
  release_id uuid not null references releases(id) on delete cascade,
  score numeric(5,2) not null default 0
    check (score >= 0 and score <= 100),
  score_breakdown jsonb not null default '{}'::jsonb,
  manual_adjustment numeric(5,2) not null default 0,
  effective_score numeric(5,2) not null default 0
    check (effective_score >= 0 and effective_score <= 100),
  notes text not null default '',
  source_execution_id uuid references automation_executions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists playlist_matches_unique_uidx
  on playlist_matches (workspace_id, playlist_id, release_id);

create index if not exists playlist_matches_release_score_idx
  on playlist_matches (workspace_id, release_id, effective_score desc);

create table if not exists outreach_campaigns (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  release_id uuid references releases(id) on delete set null,
  title text not null,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'paused', 'complete', 'archived')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists outreach_campaigns_workspace_idx
  on outreach_campaigns (workspace_id, updated_at desc);

create table if not exists outreach_messages (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  outreach_campaign_id uuid references outreach_campaigns(id) on delete set null,
  release_id uuid references releases(id) on delete set null,
  playlist_id uuid references playlists(id) on delete set null,
  curator_id uuid references curators(id) on delete set null,
  contact_id uuid references curator_contacts(id) on delete set null,
  status text not null default 'new'
    check (status in (
      'new',
      'contact_found',
      'ready_for_pitching',
      'draft_prepared',
      'approved',
      'sent',
      'replied',
      'accepted',
      'rejected',
      'follow_up_required',
      'no_contact_found',
      'cancelled'
    )),
  subject text not null default '',
  body text not null default '',
  submission_instructions text not null default '',
  source_execution_id uuid references automation_executions(id) on delete set null,
  notes text not null default '',
  last_contact_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate outreach for the same contact + release when both are set.
create unique index if not exists outreach_messages_contact_release_uidx
  on outreach_messages (workspace_id, contact_id, release_id)
  where contact_id is not null and release_id is not null and status <> 'cancelled';

create index if not exists outreach_messages_workspace_status_idx
  on outreach_messages (workspace_id, status, updated_at desc);

create table if not exists outreach_events (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  message_id uuid not null references outreach_messages(id) on delete cascade,
  event_type text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists outreach_events_message_idx
  on outreach_events (message_id, created_at desc);
