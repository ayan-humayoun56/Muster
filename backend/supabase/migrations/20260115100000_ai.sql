-- =============================================================================
-- Muster — 010: AI analysis runs and usage accounting
-- =============================================================================
-- AI is an analysis record, never a source of truth. Nothing in these tables is
-- authoritative about an employee: rows record what was analysed, by which
-- provider, from which authorized inputs, and what came back.
--
-- Prompts are constructed server-side. `input_hash` records which authorized
-- input set produced the run without storing the prompt text or the underlying
-- employee records.
-- =============================================================================

-- =============================================================================
-- ai_analysis_runs
-- =============================================================================
create table public.ai_analysis_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- NULL for organization-wide runs that are not about one employee.
  employee_id uuid,

  report_type text not null,
  period_start date not null,
  period_end date not null,

  provider text not null,
  model text not null,
  -- Digest of the exact authorized input set. Enables reproducible re-runs and
  -- cache hits without persisting the prompt or the source records.
  input_hash text not null,

  status public.ai_run_status not null default 'QUEUED',
  -- Validated output. Must satisfy the report schema before it is written here.
  output_json jsonb,
  -- Schema version of output_json, so a stored report remains interpretable
  -- after the report format changes.
  output_schema_version integer not null default 1,
  -- Explicit statement of what the run could not see. Required on completion.
  data_limitations text,

  error_message text,
  created_by uuid references auth.users (id) on delete set null,
  -- Set once the run's report is stored, linking run to report.
  performance_report_id uuid,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,

  -- Target for composite tenant-safe foreign keys (organization_id, ai_analysis_run_id).
  constraint ai_analysis_runs_org_id_key unique (organization_id, id),
  constraint ai_analysis_runs_period_ordered check (period_end >= period_start),
  constraint ai_analysis_runs_input_hash_not_blank
    check (char_length(btrim(input_hash)) > 0),
  constraint ai_analysis_runs_provider_not_blank
    check (char_length(btrim(provider)) > 0),
  constraint ai_analysis_runs_model_not_blank
    check (char_length(btrim(model)) > 0),
  constraint ai_analysis_runs_output_is_object
    check (output_json is null or jsonb_typeof(output_json) = 'object'),
  -- A finished run must record when it finished and what it could not see.
  constraint ai_analysis_runs_completion_complete
    check (status <> 'COMPLETED' or (completed_at is not null and data_limitations is not null)),
  -- A failed run must say why.
  constraint ai_analysis_runs_failure_has_message
    check (status <> 'FAILED' or (error_message is not null and char_length(btrim(error_message)) > 0)),
  constraint ai_analysis_runs_timestamps_ordered
    check (completed_at is null or started_at is null or completed_at >= started_at),
  constraint ai_analysis_runs_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade
);

comment on table public.ai_analysis_runs is
  'Record of an AI analysis run. Not authoritative: an AI run never creates, alters or decides an employee record.';
comment on column public.ai_analysis_runs.input_hash is
  'Digest of the authorized input set. Stored instead of the prompt or source rows.';
comment on column public.ai_analysis_runs.output_json is
  'Schema-validated model output. Consumers must validate against output_schema_version.';

-- Deduplicate identical queued/running work (Morning Muster retried, etc.).
create unique index ai_analysis_runs_idempotency_key
  on public.ai_analysis_runs (organization_id, report_type, employee_id, period_start, period_end, input_hash)
  where status in ('QUEUED', 'RUNNING');
-- Worker queue.
create index ai_analysis_runs_queue_idx
  on public.ai_analysis_runs (status, created_at)
  where status = 'QUEUED';
create index ai_analysis_runs_org_created_idx
  on public.ai_analysis_runs (organization_id, created_at desc);
create index ai_analysis_runs_employee_period_idx
  on public.ai_analysis_runs (organization_id, employee_id, period_start desc);
create index ai_analysis_runs_report_idx
  on public.ai_analysis_runs (performance_report_id)
  where performance_report_id is not null;

alter table public.performance_reports
  add constraint performance_reports_ai_run_fkey
  foreign key (organization_id, ai_analysis_run_id)
  references public.ai_analysis_runs (organization_id, id) on delete set null (ai_analysis_run_id);

alter table public.audit_logs
  add constraint audit_logs_ai_run_fkey
  foreign key (ai_analysis_run_id)
  references public.ai_analysis_runs (id) on delete set null;

-- =============================================================================
-- ai_usage — token and cost accounting
-- =============================================================================
-- Supports future organization-level AI quotas. estimated_cost is derived by the
-- server from a pricing table; it is stored rather than recomputed so historical
-- spend does not change when provider prices change.
-- =============================================================================
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  ai_analysis_run_id uuid references public.ai_analysis_runs (id) on delete set null,

  provider text not null,
  model text not null,
  -- Which feature consumed the call, e.g. PERFORMANCE_REPORT, DAILY_MUSTER.
  request_type text not null,

  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  estimated_cost numeric(12,6) not null default 0,
  created_at timestamptz not null default now(),

  constraint ai_usage_tokens_non_negative
    check (input_tokens >= 0 and output_tokens >= 0),
  constraint ai_usage_cost_non_negative check (estimated_cost >= 0),
  constraint ai_usage_request_type_not_blank
    check (char_length(btrim(request_type)) > 0),
  constraint ai_usage_provider_not_blank check (char_length(btrim(provider)) > 0),
  constraint ai_usage_model_not_blank check (char_length(btrim(model)) > 0)
);

comment on table public.ai_usage is
  'Per-call AI token and cost accounting. Backs future organization-level usage limits.';

-- Organization usage summary and quota checks.
create index ai_usage_org_created_idx
  on public.ai_usage (organization_id, created_at desc);
create index ai_usage_org_request_type_idx
  on public.ai_usage (organization_id, request_type, created_at desc);
create index ai_usage_run_idx
  on public.ai_usage (ai_analysis_run_id)
  where ai_analysis_run_id is not null;
