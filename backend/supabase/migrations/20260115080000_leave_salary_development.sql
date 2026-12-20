-- =============================================================================
-- Muster — 008: leave, salary, promotions, training, certifications
-- =============================================================================

-- =============================================================================
-- leave_types — tenant catalogue
-- =============================================================================
create table public.leave_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  code text,
  description text,
  -- NULL means unlimited / not tracked.
  annual_quota_days numeric(5,2),
  is_paid boolean not null default true,
  requires_approval boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint leave_types_name_not_blank check (char_length(btrim(name)) > 0),
  -- Target for composite tenant-safe foreign keys (organization_id, leave_type_id).
  constraint leave_types_org_id_key unique (organization_id, id),
  constraint leave_types_quota_positive
    check (annual_quota_days is null or annual_quota_days > 0)
);

create unique index leave_types_org_code_key
  on public.leave_types (organization_id, lower(code))
  where code is not null;
create index leave_types_org_active_idx
  on public.leave_types (organization_id, is_active);

create trigger leave_types_set_updated_at
  before update on public.leave_types
  for each row execute function private.set_updated_at();

-- =============================================================================
-- leave_requests
-- =============================================================================
create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  leave_type_id uuid not null,
  start_date date not null,
  end_date date not null,
  reason text,
  status public.leave_request_status not null default 'PENDING',
  requested_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint leave_requests_dates_ordered check (end_date >= start_date),
  -- A request spanning more than two years is a data-entry error.
  constraint leave_requests_span_sane
    check (end_date <= start_date + 730),
  -- An approved or rejected request must record the reviewer and when. A request
  -- the employee withdrew (CANCELLED) needs no reviewer. Note that requiring the
  -- reviewer fields is a data-integrity rule, not an authorization control: it
  -- stops a half-written row, and RLS is what stops the requester deciding their
  -- own case.
  constraint leave_requests_review_complete check (
    status in ('PENDING', 'CANCELLED')
    or (reviewed_by is not null and reviewed_at is not null)),
  constraint leave_requests_rejection_has_comment check (
    status <> 'REJECTED' or (review_comment is not null and char_length(btrim(review_comment)) > 0)),
  constraint leave_requests_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint leave_requests_type_fkey
    foreign key (organization_id, leave_type_id)
    references public.leave_types (organization_id, id) on delete restrict
);

comment on table public.leave_requests is
  'Leave requests. Overlap validation against existing approved leave belongs to the service layer, which owns the policy.';

-- Overlap and approval-queue queries.
create index leave_requests_employee_dates_idx
  on public.leave_requests (organization_id, employee_id, start_date desc);
create index leave_requests_pending_idx
  on public.leave_requests (organization_id, requested_at)
  where status = 'PENDING';
-- Prevent two approved requests covering the same day for one employee.
create index leave_requests_active_range_idx
  on public.leave_requests (employee_id, start_date, end_date)
  where status = 'APPROVED';

create trigger leave_requests_set_updated_at
  before update on public.leave_requests
  for each row execute function private.set_updated_at();

-- =============================================================================
-- salary_records — HIGHLY SENSITIVE
-- =============================================================================
-- Deliberately isolated in its own table so RLS can scope it tightly. Access is
-- limited to HR_ADMIN / ORGANIZATION_ADMIN, never granted through generic
-- employee policies, and an employee can read only their own salary history.
--
-- Salary periods follow the same one-open-period rule as employment history.
-- =============================================================================
create table public.salary_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  salary_amount numeric(14,2) not null,
  currency text not null,
  effective_from date not null,
  effective_to date,
  reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint salary_records_amount_non_negative check (salary_amount >= 0),
  constraint salary_records_amount_sane check (salary_amount <= 99999999999.99),
  constraint salary_records_currency_check check (currency ~ '^[A-Z]{3}$'),
  constraint salary_records_dates_ordered
    check (effective_to is null or effective_to >= effective_from),
  constraint salary_records_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade
);

comment on table public.salary_records is
  'Sensitive compensation history. RLS restricts reads to HR/admin plus the employee themself. Never exposed via generic employee policies.';

create unique index salary_records_one_open_period
  on public.salary_records (employee_id)
  where effective_to is null;
create index salary_records_employee_period_idx
  on public.salary_records (organization_id, employee_id, effective_from desc);

create trigger salary_records_set_updated_at
  before update on public.salary_records
  for each row execute function private.set_updated_at();

-- =============================================================================
-- promotions
-- =============================================================================
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  previous_title text,
  new_title text not null,
  previous_department_id uuid,
  new_department_id uuid,
  effective_date date not null,
  reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint promotions_new_title_not_blank check (char_length(btrim(new_title)) > 0),
  constraint promotions_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade,
  constraint promotions_previous_department_fkey
    foreign key (organization_id, previous_department_id)
    references public.departments (organization_id, id) on delete set null (previous_department_id),
  constraint promotions_new_department_fkey
    foreign key (organization_id, new_department_id)
    references public.departments (organization_id, id) on delete set null (new_department_id)
);

comment on table public.promotions is
  'Promotion history. A promotion implies a title change, which is also recorded in employee_employment_history.';

create index promotions_employee_idx
  on public.promotions (organization_id, employee_id, effective_date desc);

create trigger promotions_set_updated_at
  before update on public.promotions
  for each row execute function private.set_updated_at();

-- =============================================================================
-- training_records
-- =============================================================================
create table public.training_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  title text not null,
  provider text,
  -- Stored as dates rather than a timestamp range: training validity is a
  -- calendar concern and must not shift with the reader's timezone.
  start_date date,
  end_date date,
  completion_status text not null default 'PLANNED',
  score numeric(5,2),
  certificate_file_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint training_records_title_not_blank check (char_length(btrim(title)) > 0),
  constraint training_records_dates_ordered
    check (start_date is null or end_date is null or end_date >= start_date),
  constraint training_records_score_range check (score is null or score between 0 and 100),
  constraint training_records_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade
);

comment on table public.training_records is
  'Employee training history. completion_status is text because training states are expected to become tenant-configurable.';

create index training_records_employee_idx
  on public.training_records (organization_id, employee_id, end_date desc);

create trigger training_records_set_updated_at
  before update on public.training_records
  for each row execute function private.set_updated_at();

-- =============================================================================
-- certifications
-- =============================================================================
create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  name text not null,
  issuing_body text,
  issued_on date,
  -- NULL means the certification does not expire.
  expires_on date,
  credential_id text,
  document_file_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint certifications_name_not_blank check (char_length(btrim(name)) > 0),
  constraint certifications_expiry_after_issue
    check (issued_on is null or expires_on is null or expires_on >= issued_on),
  constraint certifications_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id) on delete cascade
);

comment on table public.certifications is
  'Professional certifications held by an employee.';

create index certifications_employee_idx
  on public.certifications (organization_id, employee_id, expires_on);
-- Expiry reminders.
create index certifications_expiring_idx
  on public.certifications (organization_id, expires_on)
  where expires_on is not null;

create trigger certifications_set_updated_at
  before update on public.certifications
  for each row execute function private.set_updated_at();
