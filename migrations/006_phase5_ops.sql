-- Increment E / Phase 5 ops: marketing reports from real workspace data.
-- Scheduled tasks table already exists (002). Additive only.

create table if not exists marketing_reports (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  report_type text not null default 'daily'
    check (report_type in ('daily', 'weekly', 'custom')),
  title text not null default '',
  period_start timestamptz,
  period_end timestamptz,
  summary text not null default '',
  metrics jsonb not null default '{}'::jsonb,
  source_execution_id uuid references automation_executions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketing_reports_workspace_created_idx
  on marketing_reports (workspace_id, created_at desc);

create index if not exists marketing_reports_workspace_type_idx
  on marketing_reports (workspace_id, report_type, created_at desc);
