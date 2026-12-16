-- Increment A: n8n automation foundation. Additive only; Supabase remains source of truth.

create table if not exists automation_workflows (
  id uuid primary key,
  workspace_id uuid references workspaces(id) on delete cascade,
  workflow_key text not null,
  display_name text not null,
  category text not null,
  description text not null default '',
  trigger_mode text not null default 'manual'
    check (trigger_mode in ('manual', 'schedule', 'event')),
  n8n_webhook_path text not null default '',
  enabled boolean not null default false,
  requires_approval boolean not null default false,
  implementation_status text not null default 'pending'
    check (implementation_status in ('pending', 'registered', 'configured', 'tested')),
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists automation_workflows_global_key_uidx
  on automation_workflows (workflow_key)
  where workspace_id is null;

create unique index if not exists automation_workflows_workspace_key_uidx
  on automation_workflows (workspace_id, workflow_key)
  where workspace_id is not null;

create table if not exists automation_executions (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  workflow_id uuid references automation_workflows(id) on delete set null,
  workflow_key text not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed', 'cancelled', 'unavailable', 'pending_approval')),
  idempotency_key text,
  n8n_execution_id text,
  triggered_by_user_id uuid references users(id) on delete set null,
  trigger_source text not null default 'ui'
    check (trigger_source in ('ui', 'schedule', 'callback', 'system')),
  entity_type text,
  entity_id uuid,
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  error_message text not null default '',
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists automation_executions_idempotency_uidx
  on automation_executions (workspace_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists automation_executions_workspace_created_idx
  on automation_executions (workspace_id, created_at desc);

create index if not exists automation_executions_workflow_key_idx
  on automation_executions (workspace_id, workflow_key);

create table if not exists scheduled_tasks (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  workflow_key text not null,
  cron_expression text not null default '',
  run_at timestamptz,
  enabled boolean not null default false,
  last_run_execution_id uuid references automation_executions(id) on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists scheduled_tasks_workspace_idx on scheduled_tasks (workspace_id, enabled);

create table if not exists publication_queue (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  platform text not null,
  status text not null default 'pending_approval'
    check (status in ('pending_approval', 'approved', 'queued', 'publishing', 'published', 'failed', 'cancelled')),
  entity_type text,
  entity_id uuid,
  execution_id uuid references automation_executions(id) on delete set null,
  idempotency_key text,
  scheduled_for timestamptz,
  payload jsonb not null default '{}'::jsonb,
  error_message text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists publication_queue_idempotency_uidx
  on publication_queue (workspace_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists publication_queue_workspace_status_idx
  on publication_queue (workspace_id, status, scheduled_for);

create table if not exists approval_requests (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_type text not null,
  entity_id uuid,
  title text not null,
  summary text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  requested_by_execution_id uuid references automation_executions(id) on delete set null,
  decided_by_user_id uuid references users(id) on delete set null,
  decided_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists approval_requests_workspace_status_idx
  on approval_requests (workspace_id, status, created_at desc);

create table if not exists workflow_errors (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  execution_id uuid references automation_executions(id) on delete cascade,
  workflow_key text not null default '',
  node_name text not null default '',
  error_code text not null default '',
  detail jsonb not null default '{}'::jsonb,
  retryable boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists workflow_errors_execution_idx on workflow_errors (execution_id, created_at desc);
create index if not exists workflow_errors_workspace_idx on workflow_errors (workspace_id, created_at desc);
