-- =============================================================================
-- Muster — 007: goals, KPIs, feedback, performance reviews and reports
-- =============================================================================

-- =============================================================================
-- goals
-- =============================================================================
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  title text not null,
  description text,
  start_date date not null,
  end_date date,
  status public.goal_status not null default 'NOT_STARTED',
  progress_percentage integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint goals_title_not_blank check (char_length(btrim(title)) > 0),
  constraint goals_dates_ordered check (end_date is null or end_date >= start_date),
  constraint goals_progress_range check (progress_percentage between 0 and 100),
  -- A completed goal must be at 100%.
  constraint goals_completed_is_full check (
    status <> 'COMPLETED' or progress_percentage = 100),
  constraint goals_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade
);

comment on table public.goals is
  'Employee goals. Progress is a plain percentage; derived metrics are computed centrally, not stored here.';

create index goals_employee_idx
  on public.goals (organization_id, employee_id, end_date desc);
create index goals_org_status_idx
  on public.goals (organization_id, status, end_date);

create trigger goals_set_updated_at
  before update on public.goals
  for each row execute function private.set_updated_at();

-- =============================================================================
-- kpis — tenant KPI definitions (separate from employee measurements)
-- =============================================================================
create table public.kpis (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  description text,
  measurement_type public.kpi_measurement_type not null default 'NUMERIC',
  -- Null target means the KPI is tracked but not yet benchmarked.
  target_value numeric(12,2),
  unit text,
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint kpis_name_not_blank check (char_length(btrim(name)) > 0),
  -- Target for composite tenant-safe foreign keys (organization_id, kpi_id).
  constraint kpis_org_id_key unique (organization_id, id),
  -- A percentage KPI must state its unit so progress maths stays unambiguous.
  constraint kpis_percentage_unit check (
    measurement_type <> 'PERCENTAGE' or unit = '%')
);

comment on table public.kpis is
  'Tenant KPI catalogue. Kept separate from employee_kpis so a new KPI never requires touching employee rows.';

create index kpis_org_active_idx
  on public.kpis (organization_id, is_active);

create trigger kpis_set_updated_at
  before update on public.kpis
  for each row execute function private.set_updated_at();

-- =============================================================================
-- employee_kpis — a KPI measured for one employee in one period
-- =============================================================================
create table public.employee_kpis (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  kpi_id uuid not null,
  period_start date not null,
  period_end date not null,
  actual_value numeric(12,2),
  progress_percentage integer,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint employee_kpis_period_ordered check (period_end >= period_start),
  -- One measurement per employee, per KPI, per period.
  constraint employee_kpis_unique_measurement
    unique (employee_id, kpi_id, period_start, period_end),
  constraint employee_kpis_progress_range
    check (progress_percentage is null or progress_percentage between 0 and 100),
  constraint employee_kpis_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint employee_kpis_kpi_fkey
    foreign key (organization_id, kpi_id)
    references public.kpis (organization_id, id) on delete cascade
);

create index employee_kpis_employee_period_idx
  on public.employee_kpis (organization_id, employee_id, period_start desc);
create index employee_kpis_kpi_idx
  on public.employee_kpis (organization_id, kpi_id);

create trigger employee_kpis_set_updated_at
  before update on public.employee_kpis
  for each row execute function private.set_updated_at();

-- =============================================================================
-- feedback
-- =============================================================================
-- `visibility` is the access control. RESTRICTED feedback is visible to HR/admin
-- and the author only, and must never reach peers. The author is always able to
-- read their own feedback regardless of visibility.
-- =============================================================================
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- The person the feedback is about.
  employee_id uuid not null,
  -- The person who wrote it.
  author_employee_id uuid not null,
  feedback_type public.feedback_type not null default 'MANAGER',
  visibility public.feedback_visibility not null default 'HR_ONLY',
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint feedback_content_not_blank check (char_length(btrim(content)) > 0),
  constraint feedback_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint feedback_author_fkey
    foreign key (organization_id, author_employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint feedback_no_self_feedback check (author_employee_id <> employee_id)
);

comment on table public.feedback is
  'Structured manager/peer feedback. Sensitive: visibility is enforced by RLS, not by the UI.';

create index feedback_employee_idx
  on public.feedback (organization_id, employee_id, created_at desc);
create index feedback_author_idx
  on public.feedback (organization_id, author_employee_id, created_at desc);

create trigger feedback_set_updated_at
  before update on public.feedback
  for each row execute function private.set_updated_at();

-- =============================================================================
-- performance_reviews
-- =============================================================================
-- Human-authored and human-finalized. A review reaching FINALIZED requires an
-- explicit finalization timestamp, which is what stops an automated process from
-- silently closing a review.
-- =============================================================================
create table public.performance_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  reviewer_employee_id uuid not null,
  period_start date not null,
  period_end date not null,
  status public.performance_review_status not null default 'DRAFT',
  summary text,
  strengths text,
  areas_for_improvement text,
  manager_comments text,
  employee_comments text,
  submitted_at timestamptz,
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint performance_reviews_period_ordered check (period_end >= period_start),
  -- At most one review per employee, per reviewer, per period.
  constraint performance_reviews_unique_period
    unique (employee_id, reviewer_employee_id, period_start, period_end),
  constraint performance_reviews_no_self_review check (reviewer_employee_id <> employee_id),
  constraint performance_reviews_finalized_requires_timestamp
    check (status <> 'FINALIZED' or finalized_at is not null),
  constraint performance_reviews_submitted_requires_timestamp
    check (status NOT IN ('SUBMITTED', 'ACKNOWLEDGED', 'FINALIZED') or submitted_at is not null),
  constraint performance_reviews_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint performance_reviews_reviewer_fkey
    foreign key (organization_id, reviewer_employee_id)
    references public.employees (organization_id, id) on delete cascade
);

comment on table public.performance_reviews is
  'Performance reviews. AI may contribute observations to performance_reports, but the review itself is human-authored and human-finalized.';

create index performance_reviews_employee_period_idx
  on public.performance_reviews (organization_id, employee_id, period_start desc);
create index performance_reviews_reviewer_idx
  on public.performance_reviews (organization_id, reviewer_employee_id, status);

create trigger performance_reviews_set_updated_at
  before update on public.performance_reviews
  for each row execute function private.set_updated_at();

-- =============================================================================
-- performance_reports — human-reviewable analysis output
-- =============================================================================
-- Structured sections are JSONB because their shape is expected to evolve with
-- the reporting format, and because the whole document is read as a unit. The
-- required narrative sections stay in typed columns so they remain queryable and
-- cannot be silently omitted.
-- =============================================================================
create table public.performance_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  period_start date not null,
  period_end date not null,
  report_type text not null default 'PERFORMANCE_SUMMARY',

  summary text not null,
  attendance_observations jsonb not null default '{}'::jsonb,
  task_observations jsonb not null default '{}'::jsonb,
  positive_trends jsonb not null default '[]'::jsonb,
  areas_for_review jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  -- Mandatory: an AI-derived report must state what it could not see.
  data_limitations text not null,

  -- Set when the report was produced by an AI run; NULL for human-authored.
  ai_analysis_run_id uuid,
  -- Who is accountable for the report. A report is never its own author.
  created_by uuid references auth.users (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint performance_reports_period_ordered check (period_end >= period_start),
  constraint performance_reports_summary_not_blank check (char_length(btrim(summary)) > 0),
  constraint performance_reports_limitations_required
    check (char_length(btrim(data_limitations)) > 0),
  constraint performance_reports_json_shapes check (
    jsonb_typeof(attendance_observations) = 'object'
    and jsonb_typeof(task_observations) = 'object'
    and jsonb_typeof(positive_trends) = 'array'
    and jsonb_typeof(areas_for_review) = 'array'
    and jsonb_typeof(recommendations) = 'array'),
  constraint performance_reports_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  -- A report must be reviewed by someone other than its author.
  constraint performance_reports_reviewed_by_other
    check (reviewed_by is null or created_by is null or reviewed_by <> created_by)
);

comment on table public.performance_reports is
  'Human-reviewable performance reports. AI output lands here only after schema validation and always with data_limitations filled in.';

create index performance_reports_employee_period_idx
  on public.performance_reports (organization_id, employee_id, period_start desc);
create index performance_reports_org_type_idx
  on public.performance_reports (organization_id, report_type, created_at desc);
-- Unreviewed AI-derived reports queue.
create index performance_reports_review_queue_idx
  on public.performance_reports (organization_id, created_at)
  where reviewed_by is null;

create trigger performance_reports_set_updated_at
  before update on public.performance_reports
  for each row execute function private.set_updated_at();
