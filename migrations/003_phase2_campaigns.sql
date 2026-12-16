-- Increment B / Phase 2: campaigns, content studio, AI tasks, artist brain.
-- Additive only. Automation tables from 002 remain the execution spine.

create table if not exists campaigns (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  release_id uuid references releases(id) on delete set null,
  title text not null,
  objective text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'planning', 'active', 'paused', 'complete', 'archived')),
  strategy_summary text not null default '',
  audience text not null default '',
  channels jsonb not null default '[]'::jsonb,
  timeline jsonb not null default '[]'::jsonb,
  content_ideas jsonb not null default '[]'::jsonb,
  posting_frequency text not null default '',
  experiments jsonb not null default '[]'::jsonb,
  approval_status text not null default 'none'
    check (approval_status in ('none', 'pending', 'approved', 'rejected')),
  source_execution_id uuid references automation_executions(id) on delete set null,
  notes text not null default '',
  started_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists campaigns_workspace_updated_idx
  on campaigns (workspace_id, updated_at desc);

create index if not exists campaigns_release_idx on campaigns (release_id);

create table if not exists campaign_tasks (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  campaign_id uuid not null references campaigns(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'todo'
    check (status in ('todo', 'doing', 'done', 'cancelled')),
  due_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists campaign_tasks_campaign_idx
  on campaign_tasks (campaign_id, sort_order, created_at);

create table if not exists content_items (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete set null,
  release_id uuid references releases(id) on delete set null,
  platform text not null default 'instagram'
    check (platform in ('instagram', 'tiktok', 'youtube', 'facebook', 'other')),
  content_type text not null default 'post'
    check (content_type in ('post', 'reel', 'story', 'short', 'video', 'carousel', 'other')),
  title text not null default '',
  caption text not null default '',
  description text not null default '',
  hashtags text[] not null default '{}',
  video_concept text not null default '',
  visual_direction text not null default '',
  cta text not null default '',
  suggested_audio_note text not null default '',
  recommended_publish_at timestamptz,
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'approved', 'rejected', 'scheduled', 'published', 'archived')),
  source_execution_id uuid references automation_executions(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists content_items_workspace_status_idx
  on content_items (workspace_id, status, updated_at desc);

create index if not exists content_items_campaign_idx on content_items (campaign_id);

create table if not exists content_assets (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  content_item_id uuid not null references content_items(id) on delete cascade,
  media_asset_id uuid not null references media_assets(id) on delete cascade,
  role text not null default 'primary'
    check (role in ('primary', 'reference', 'other')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index if not exists content_assets_item_media_uidx
  on content_assets (content_item_id, media_asset_id);

create table if not exists ai_tasks (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  task_type text not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed', 'cancelled')),
  entity_type text,
  entity_id uuid,
  execution_id uuid references automation_executions(id) on delete set null,
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  error_message text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_tasks_workspace_created_idx
  on ai_tasks (workspace_id, created_at desc);

create table if not exists artist_brain_entries (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  category text not null default 'other'
    check (category in (
      'biography', 'identity', 'genre', 'release', 'track', 'visual',
      'brand', 'communication', 'campaign', 'content_example', 'other'
    )),
  title text not null,
  body text not null default '',
  source_entity_type text,
  source_entity_id uuid,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists artist_brain_workspace_updated_idx
  on artist_brain_entries (workspace_id, updated_at desc);

create index if not exists artist_brain_category_idx
  on artist_brain_entries (workspace_id, category);
