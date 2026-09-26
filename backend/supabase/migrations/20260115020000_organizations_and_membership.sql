-- =============================================================================
-- Muster — 002: internal helper schema, organizations, membership
-- =============================================================================
-- The `private` schema holds internal functions (authorization helpers, trigger
-- functions). It is not exposed through the Supabase API, so these functions
-- cannot be called as RPCs by a client. Policies reference them fully qualified.
-- =============================================================================

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Generic updated_at maintenance
-- -----------------------------------------------------------------------------
-- The only non-trivial trigger in the schema. It exists so that no table can
-- silently drift out of sync on updated_at. Business rules deliberately live in
-- the application/service layer, not in triggers.
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function private.set_updated_at() is
  'Sets NEW.updated_at to now(). Applied by trigger to every mutable table.';

-- =============================================================================
-- organizations — the tenant root
-- =============================================================================
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  status public.organization_status not null default 'ACTIVE',
  logo_url text,
  -- Stored explicitly so attendance interpretation can be performed in the
  -- tenant's local time without guessing. Never inferred from the server.
  timezone text not null default 'UTC',
  default_currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint organizations_slug_format_check
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint organizations_slug_length_check
    check (char_length(slug) between 2 and 63),
  constraint organizations_name_not_blank check (char_length(btrim(name)) > 0),
  -- IANA timezone names, e.g. 'Asia/Karachi'. Rejected at write time so a bad
  -- value cannot silently shift every attendance calculation for a tenant.
  constraint organizations_timezone_check
    check (timezone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)+$'),
  constraint organizations_currency_check
    check (default_currency ~ '^[A-Z]{3}$')
);

comment on column public.organizations.timezone is
  'IANA timezone name used to interpret attendance times for this tenant.';

create unique index organizations_slug_key on public.organizations (lower(slug));

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function private.set_updated_at();

-- =============================================================================
-- platform_admins — explicit allowlist for cross-tenant access
-- =============================================================================
-- The documented RBAC model includes `platform_super_admin` as a role, but a role
-- value alone must never be a global bypass. Holding PLATFORM_SUPER_ADMIN in
-- organization_members grants nothing on its own. Cross-tenant access requires an
-- explicit row here, which can only be written by a service-role/server context.
--
-- This is the control that stops a compromised or careless membership row from
-- escalating into platform-wide visibility.
-- =============================================================================
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  note text,

  constraint platform_admins_no_self_reference check (created_by is null or created_by <> user_id)
);

comment on table public.platform_admins is
  'Explicit cross-tenant allowlist. Membership role PLATFORM_SUPER_ADMIN is necessary but not sufficient; a row here is also required.';

-- =============================================================================
-- organization_members — links an authenticated user to a tenant
-- =============================================================================
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.membership_role not null default 'EMPLOYEE',
  status public.membership_status not null default 'INVITED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- A user holds at most one membership row per organization. Re-inviting an
  -- existing member reuses the row rather than creating a second role.
  constraint organization_members_org_user_key unique (organization_id, user_id)
);

create index organization_members_user_id_idx
  on public.organization_members (user_id);
create index organization_members_org_role_idx
  on public.organization_members (organization_id, role);
-- Partial index: the authorization helpers only ever look at ACTIVE members, so
-- revoked/suspended rows should not bloat that lookup.
create index organization_members_active_lookup_idx
  on public.organization_members (user_id, organization_id)
  where status = 'ACTIVE';

create trigger organization_members_set_updated_at
  before update on public.organization_members
  for each row execute function private.set_updated_at();
