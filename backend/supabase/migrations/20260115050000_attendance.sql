-- =============================================================================
-- Muster — 005: attendance
-- =============================================================================
-- Two layers, per the architecture document:
--   attendance_events    append-oriented raw signals (check in / check out)
--   attendance_records   one interpreted daily state per employee per day
--
-- Interpretation rules are tenant configuration (attendance_settings), never
-- hard-coded values.
-- =============================================================================

-- =============================================================================
-- attendance_settings — tenant attendance policy
-- =============================================================================
-- Overridable per branch and per department so a tenant with multiple sites does
-- not need a schema change. Resolution order is department, then branch, then
-- organization; NULL means "inherit". The resolution query belongs in the service
-- layer so the precedence rule is written down in exactly one place.
-- =============================================================================
create table public.attendance_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,

  work_start_time time not null default '09:00',
  work_end_time time not null default '17:00',
  -- Minutes after work_start_time before a check-in counts as late.
  grace_period_minutes integer not null default 0,
  -- Lateness beyond this many minutes is recorded as LATE.
  late_threshold_minutes integer not null default 15,
  -- Worked minutes below this value make the day a HALF_DAY.
  half_day_threshold_minutes integer not null default 240,
  minimum_work_minutes integer not null default 480,
  allow_multiple_sessions boolean not null default false,
  -- Standard working days; used to decide which days require attendance.
  working_days smallint[] not null default '{1,2,3,4,5}',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint attendance_settings_times_ordered
    check (work_end_time > work_start_time),
  constraint attendance_settings_grace_non_negative
    check (grace_period_minutes >= 0),
  constraint attendance_settings_late_threshold_non_negative
    check (late_threshold_minutes >= 0),
  constraint attendance_settings_minutes_positive check (
    half_day_threshold_minutes > 0 and minimum_work_minutes > 0),
  constraint attendance_settings_half_day_under_full
    check (half_day_threshold_minutes < minimum_work_minutes),
  constraint attendance_settings_working_days_valid check (
    working_days <@ array[1,2,3,4,5,6,7]::smallint[]
    and cardinality(working_days) > 0
  ),
  constraint attendance_settings_branch_fkey
    foreign key (organization_id, branch_id)
    references public.branches (organization_id, id) on delete cascade,
  constraint attendance_settings_department_fkey
    foreign key (organization_id, department_id)
    references public.departments (organization_id, id) on delete cascade
);

comment on table public.attendance_settings is
  'Tenant attendance policy. Thresholds live here so they are never hard-coded. Department overrides branch overrides organization.';

-- One effective row per scope. A NULL branch_id or department_id is the
-- organization-wide default, which partial unique indexes cannot express, so this
-- is enforced by a trigger-free expression index.
create unique index attendance_settings_org_default_key
  on public.attendance_settings (organization_id)
  where branch_id is null and department_id is null;
create unique index attendance_settings_branch_default_key
  on public.attendance_settings (organization_id, branch_id)
  where branch_id is not null and department_id is null;
create unique index attendance_settings_department_key
  on public.attendance_settings (organization_id, department_id)
  where department_id is not null;

create trigger attendance_settings_set_updated_at
  before update on public.attendance_settings
  for each row execute function private.set_updated_at();

-- =============================================================================
-- attendance_events — raw append-oriented signals
-- =============================================================================
-- Employees never write their own attendance. The server resolves employee_id
-- from the session and creates the event; RLS allows inserts only for the
-- employee's own record and only from an unprivileged role.
-- =============================================================================
create table public.attendance_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  event_type public.attendance_event_type not null,
  event_timestamp timestamptz not null,
  source public.attendance_source not null default 'WEB',
  -- Device id, coordinates, offline-capture flag, etc. Free-form by design so
  -- new capture methods do not require a migration.
  metadata jsonb not null default '{}'::jsonb,
  -- NULL for events produced by a scheduled job or a trusted integration.
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),

  constraint attendance_events_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint attendance_events_metadata_is_object
    check (jsonb_typeof(metadata) = 'object')
);

comment on table public.attendance_events is
  'Append-oriented raw attendance signals. Corrections are recorded as new ADMIN_CORRECTION events, never as edits.';

-- One check-in and one check-out per employee per instant; a retried webhook with
-- the same payload cannot create a duplicate row.
create unique index attendance_events_idempotency_key
  on public.attendance_events (organization_id, employee_id, event_type, event_timestamp);
create index attendance_events_employee_time_idx
  on public.attendance_events (organization_id, employee_id, event_timestamp desc);
create index attendance_events_org_created_idx
  on public.attendance_events (organization_id, created_at desc);

-- =============================================================================
-- attendance_records — one interpreted daily state
-- =============================================================================
create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  attendance_date date not null,

  check_in_at timestamptz,
  check_out_at timestamptz,
  status public.attendance_status not null default 'ABSENT',
  late_minutes integer not null default 0,
  early_departure_minutes integer not null default 0,
  worked_minutes integer not null default 0,
  correction_status public.attendance_correction_status not null default 'NONE',
  notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- The prompt's core requirement: one record per organization+employee+date,
  -- enforced by the database rather than the client.
  constraint attendance_records_org_employee_date_key
    unique (organization_id, employee_id, attendance_date),
  -- Target for composite tenant-safe foreign keys, e.g. attendance_corrections.
  constraint attendance_records_org_id_key
    unique (organization_id, id),
  constraint attendance_records_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint attendance_records_checkout_after_checkin
    check (check_out_at is null or check_in_at is null or check_out_at >= check_in_at),
  constraint attendance_records_minutes_non_negative check (
    late_minutes >= 0 and early_departure_minutes >= 0 and worked_minutes >= 0),
  -- A worked duration longer than a day is always a data-entry error.
  constraint attendance_records_worked_minutes_sane check (worked_minutes <= 1440),
  -- LEAVE / ABSENT are interpreted states and cannot carry a worked duration.
  constraint attendance_records_no_duration_when_absent
    check (status not in ('ABSENT', 'LEAVE') or worked_minutes = 0)
);

comment on table public.attendance_records is
  'Interpreted daily attendance. Uniqueness on (organization_id, employee_id, attendance_date) is the duplicate-prevention guarantee.';

-- Primary reporting access path: one employee across a date range.
create index attendance_records_employee_date_idx
  on public.attendance_records (organization_id, employee_id, attendance_date desc);
create index attendance_records_org_date_status_idx
  on public.attendance_records (organization_id, attendance_date, status);
-- Partial index for the missing-checkout scheduled job.
create index attendance_records_open_checkout_idx
  on public.attendance_records (organization_id, attendance_date)
  where check_out_at is null and status <> 'LEAVE';

create trigger attendance_records_set_updated_at
  before update on public.attendance_records
  for each row execute function private.set_updated_at();

-- =============================================================================
-- attendance_corrections — auditable amendment trail
-- =============================================================================
-- The interpreted record may be amended, but never silently: the original and
-- corrected payloads are both retained, with actor, reason and timestamps.
-- =============================================================================
create table public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  attendance_record_id uuid not null,
  requested_by uuid references auth.users (id) on delete set null,
  approved_by uuid references auth.users (id) on delete set null,
  -- Full before/after snapshots of the interpreted fields.
  original_data jsonb not null,
  corrected_data jsonb not null,
  reason text not null,
  status public.attendance_correction_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  approved_at timestamptz,

  constraint attendance_corrections_record_fkey
    foreign key (organization_id, attendance_record_id)
    references public.attendance_records (organization_id, id) on delete cascade,
  constraint attendance_corrections_reason_not_blank
    check (char_length(btrim(reason)) > 0),
  constraint attendance_corrections_payloads_are_objects check (
    jsonb_typeof(original_data) = 'object' and jsonb_typeof(corrected_data) = 'object'),
  -- An approved correction must record who approved it and when.
  constraint attendance_corrections_approval_complete check (
    status <> 'APPROVED' or (approved_by is not null and approved_at is not null)),
  -- Approver must differ from requester: a correction cannot self-approve.
  constraint attendance_corrections_no_self_approval
    check (approved_by is null or requested_by is null or approved_by <> requested_by)
);

comment on table public.attendance_corrections is
  'Auditable attendance amendments. Employees never write here; only HR/admin may request, and a different authorized user must approve.';

create unique index attendance_corrections_one_pending_per_record
  on public.attendance_corrections (attendance_record_id)
  where status = 'PENDING';
create index attendance_corrections_record_idx
  on public.attendance_corrections (organization_id, attendance_record_id, created_at desc);
create index attendance_corrections_org_status_idx
  on public.attendance_corrections (organization_id, status);
