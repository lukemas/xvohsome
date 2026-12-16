-- Increment D / Phase 4 (+ analytics snapshots): social accounts, scheduling, publications.
-- Additive only. Never imply a platform is connected without a real account row.

create table if not exists social_accounts (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  platform text not null
    check (platform in ('instagram', 'tiktok', 'youtube', 'facebook')),
  account_name text not null default '',
  external_account_id text not null default '',
  profile_url text not null default '',
  status text not null default 'disconnected'
    check (status in ('disconnected', 'pending', 'connected', 'error', 'revoked')),
  scopes text[] not null default '{}',
  last_synced_at timestamptz,
  last_error text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists social_accounts_workspace_platform_external_uidx
  on social_accounts (workspace_id, platform, external_account_id)
  where external_account_id <> '';

create index if not exists social_accounts_workspace_platform_idx
  on social_accounts (workspace_id, platform, status);

-- Encrypted OAuth tokens. Ciphertext only; never returned to the browser.
create table if not exists oauth_tokens (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  social_account_id uuid not null references social_accounts(id) on delete cascade,
  token_kind text not null default 'access'
    check (token_kind in ('access', 'refresh', 'page')),
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists oauth_tokens_account_kind_uidx
  on oauth_tokens (social_account_id, token_kind);

create table if not exists scheduled_posts (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  social_account_id uuid references social_accounts(id) on delete set null,
  content_item_id uuid references content_items(id) on delete set null,
  publication_queue_id uuid references publication_queue(id) on delete set null,
  platform text not null
    check (platform in ('instagram', 'tiktok', 'youtube', 'facebook', 'other')),
  title text not null default '',
  caption text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'publishing', 'published', 'failed', 'cancelled', 'paused')),
  scheduled_for timestamptz,
  published_at timestamptz,
  external_post_id text not null default '',
  external_url text not null default '',
  error_message text not null default '',
  source_execution_id uuid references automation_executions(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists scheduled_posts_workspace_schedule_idx
  on scheduled_posts (workspace_id, scheduled_for, status);

create index if not exists scheduled_posts_content_idx
  on scheduled_posts (content_item_id);

create table if not exists publications (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  social_account_id uuid references social_accounts(id) on delete set null,
  scheduled_post_id uuid references scheduled_posts(id) on delete set null,
  content_item_id uuid references content_items(id) on delete set null,
  platform text not null
    check (platform in ('instagram', 'tiktok', 'youtube', 'facebook', 'other')),
  status text not null default 'published'
    check (status in ('published', 'failed', 'deleted')),
  external_post_id text not null default '',
  external_url text not null default '',
  published_at timestamptz not null default now(),
  metrics jsonb not null default '{}'::jsonb,
  source_execution_id uuid references automation_executions(id) on delete set null,
  raw_response jsonb not null default '{}'::jsonb,
  error_message text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists publications_platform_external_uidx
  on publications (workspace_id, platform, external_post_id)
  where external_post_id <> '';

create index if not exists publications_workspace_published_idx
  on publications (workspace_id, published_at desc);

-- Phase 5 analytics snapshots shipped early with Increment D collection workflow.
create table if not exists analytics_snapshots (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  platform text not null default 'all'
    check (platform in ('instagram', 'tiktok', 'youtube', 'facebook', 'all', 'other')),
  period_start date not null,
  period_end date not null,
  metrics jsonb not null default '{}'::jsonb,
  source text not null default 'n8n'
    check (source in ('n8n', 'manual', 'api')),
  source_execution_id uuid references automation_executions(id) on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists analytics_snapshots_workspace_period_idx
  on analytics_snapshots (workspace_id, period_end desc, platform);
