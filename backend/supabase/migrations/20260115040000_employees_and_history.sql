-- =============================================================================
-- Muster — 004: employees and employment history
-- =============================================================================

-- =============================================================================
-- employees
-- =============================================================================
-- `user_id` is nullable on purpose: HR frequently records a person before that
-- person has login credentials, and an employee record must outlive the person's
-- account. `on delete set null` keeps history intact if the auth user is removed.
--
-- Tenant integrity is enforced with COMPOSITE foreign keys. A plain
-- `manager_employee_id -> employees(id)` would happily accept a manager from
-- another organization. Every cross-table employee reference therefore includes
-- organization_id and targets the (organization_id, id) unique key.
-- =============================================================================
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,

  employee_number text not null,
  first_name text not null,
  last_name text not null,
  -- Always populated and never allowed to drift from the name parts.
  display_name text generated always as (btrim(first_name || ' ' || last_name)) stored,

  email text,
  phone text,
  job_title text,

  branch_id uuid,
  department_id uuid,
  manager_employee_id uuid,

  employment_status public.employee_status not null default 'ACTIVE',
  hire_date date not null,
  termination_date date,

  avatar_url text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Soft deletion. Employee history (attendance, tasks, performance) must
  -- survive archival, so rows are never hard-deleted by application code.
  deleted_at timestamptz,

  -- Target for composite tenant-safe foreign keys from other tables.
  constraint employees_org_id_key unique (organization_id, id),

  constraint employees_number_format_check
    check (employee_number ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$'),
  constraint employees_first_name_not_blank check (char_length(btrim(first_name)) > 0),
  constraint employees_last_name_not_blank check (char_length(btrim(last_name)) > 0),
  constraint employees_email_format_check
    check (email is null or email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint employees_dates_ordered
    check (termination_date is null or termination_date >= hire_date),
  -- Prompt requirement: an employee may not manage themselves.
  constraint employees_no_self_management check (manager_employee_id is null or manager_employee_id <> id),
  -- A terminated employee must have a termination date, and vice versa: an
  -- active employee carrying a termination date is contradictory data, so the
  -- two are tied together rather than only checked in one direction.
  constraint employees_termination_consistent
    check ((employment_status = 'TERMINATED') = (termination_date is not null)),
  -- Archival must be accompanied by a non-active employment status.
  constraint employees_deleted_requires_inactive
    check (deleted_at is null or employment_status <> 'ACTIVE'),

  -- Same-organization branch / department references.
  constraint employees_branch_fkey
    foreign key (organization_id, branch_id)
    references public.branches (organization_id, id)
    on delete set null (branch_id),
  constraint employees_department_fkey
    foreign key (organization_id, department_id)
    references public.departments (organization_id, id)
    on delete set null (department_id),
  -- Same-organization manager. A manager from another tenant is rejected by the
  -- database, not by application code.
  constraint employees_manager_fkey
    foreign key (organization_id, manager_employee_id)
    references public.employees (organization_id, id)
    on delete set null (manager_employee_id)
);

comment on column public.employees.user_id is
  'Nullable. An employee may exist with no login account; the record outlives the auth user.';
comment on column public.employees.deleted_at is
  'Soft-delete marker. Employee history must survive archival, so rows are archived rather than removed.';
comment on table public.employees is
  'Employee identity. Separate from auth.users and user_profiles by design.';

create unique index employees_org_number_key
  on public.employees (organization_id, lower(employee_number));
-- One auth identity maps to at most one employee per organization.
create unique index employees_org_user_key
  on public.employees (organization_id, user_id)
  where user_id is not null;
create index employees_user_id_idx
  on public.employees (user_id)
  where user_id is not null;
create index employees_org_manager_idx
  on public.employees (organization_id, manager_employee_id)
  where manager_employee_id is not null;
create index employees_org_department_idx
  on public.employees (organization_id, department_id)
  where department_id is not null;
create index employees_org_branch_idx
  on public.employees (organization_id, branch_id)
  where branch_id is not null;
-- Listing queries filter out archived rows on nearly every screen.
create index employees_org_active_idx
  on public.employees (organization_id, employment_status)
  where deleted_at is null;

create trigger employees_set_updated_at
  before update on public.employees
  for each row execute function private.set_updated_at();

-- Deferred: departments.manager_employee_id can only be constrained once
-- employees exists.
alter table public.departments
  add constraint departments_manager_fkey
  foreign key (organization_id, manager_employee_id)
  references public.employees (organization_id, id)
  on delete set null (manager_employee_id);

-- =============================================================================
-- employee_employment_history
-- =============================================================================
-- Period-based ("SCD2") history: each row is the state an employee held between
-- effective_from and effective_to. Changing department or manager closes the
-- current row and opens a new one, so no historical value is ever overwritten.
--
-- `effective_to is null` means "current". A partial unique index guarantees at
-- most one open period per employee, which is the invariant the type itself
-- cannot express.
-- =============================================================================
create table public.employee_employment_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,

  branch_id uuid,
  department_id uuid,
  manager_employee_id uuid,
  job_title text,

  employment_status public.employee_status not null,
  event_type public.employment_history_event_type not null default 'STATUS_CHANGE',
  effective_from date not null,
  effective_to date,
  reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),

  constraint employee_employment_history_dates_ordered
    check (effective_to is null or effective_to >= effective_from),
  constraint employee_employment_history_employee_fkey
    foreign key (organization_id, employee_id)
    references public.employees (organization_id, id)
    on delete cascade,
  constraint employee_employment_history_branch_fkey
    foreign key (organization_id, branch_id)
    references public.branches (organization_id, id)
    on delete set null (branch_id),
  constraint employee_employment_history_department_fkey
    foreign key (organization_id, department_id)
    references public.departments (organization_id, id)
    on delete set null (department_id),
  constraint employee_employment_history_manager_fkey
    foreign key (organization_id, manager_employee_id)
    references public.employees (organization_id, id)
    on delete set null (manager_employee_id)
);

comment on table public.employee_employment_history is
  'Append-oriented employment periods. Never updated in place; a change closes the open period and opens a new one.';

-- At most one open-ended period per employee.
create unique index employee_employment_history_one_open_period
  on public.employee_employment_history (employee_id)
  where effective_to is null;
-- Point-in-time lookup: "where was this employee on date X?"
create index employee_employment_history_lookup_idx
  on public.employee_employment_history (organization_id, employee_id, effective_from desc);
-- Overlap detection support for the service layer.
create index employee_employment_history_period_idx
  on public.employee_employment_history (employee_id, effective_from, effective_to);
