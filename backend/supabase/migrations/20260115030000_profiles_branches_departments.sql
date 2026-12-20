-- =============================================================================
-- Muster — 003: user profiles, branches, departments
-- =============================================================================

-- =============================================================================
-- user_profiles — application profile for an authenticated identity
-- =============================================================================
-- Deliberately separate from employees: a person may authenticate without being
-- an employee, and an employee record must survive the person leaving. No
-- credential material is stored here; passwords remain managed by Supabase Auth.
-- =============================================================================
create table public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint user_profiles_full_name_not_blank
    check (full_name is null or char_length(btrim(full_name)) > 0)
);

create trigger user_profiles_set_updated_at
  before update on public.user_profiles
  for each row execute function private.set_updated_at();

-- =============================================================================
-- branches
-- =============================================================================
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  code text,
  address text,
  city text,
  country text,
  -- Optional per-branch override. When null the organization timezone applies.
  -- Stored so a multi-region tenant does not require a schema change later.
  timezone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint branches_name_not_blank check (char_length(btrim(name)) > 0),
  constraint branches_code_format_check
    check (code is null or code ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$'),
  constraint branches_timezone_check
    check (timezone is null or timezone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)+$'),
  -- Target for composite tenant-safe foreign keys (organization_id, branch_id).
  constraint branches_org_id_key unique (organization_id, id)
);

-- Code is optional, so uniqueness applies only where a code was actually set.
create unique index branches_org_code_key
  on public.branches (organization_id, lower(code))
  where code is not null;

create index branches_org_active_idx
  on public.branches (organization_id, is_active);

create trigger branches_set_updated_at
  before update on public.branches
  for each row execute function private.set_updated_at();

-- =============================================================================
-- departments
-- =============================================================================
-- branch_id is nullable on purpose. The architecture document nests departments
-- under a branch, but not every tenant is organised geographically. NULL means
-- "organization-wide department" and is a valid state, not missing data.
-- =============================================================================
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  name text not null,
  code text,
  description text,
  manager_employee_id uuid, -- FK added in migration 005 (employees not yet created)
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint departments_name_not_blank check (char_length(btrim(name)) > 0),
  constraint departments_code_format_check
    check (code is null or code ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$'),
  -- Target for composite tenant-safe foreign keys (organization_id, department_id).
  constraint departments_org_id_key unique (organization_id, id)
);

create unique index departments_org_code_key
  on public.departments (organization_id, lower(code))
  where code is not null;

-- Tenant-scoped lookups dominate every listing query.
create index departments_org_active_idx
  on public.departments (organization_id, is_active);
create index departments_branch_idx
  on public.departments (branch_id)
  where branch_id is not null;

create trigger departments_set_updated_at
  before update on public.departments
  for each row execute function private.set_updated_at();
