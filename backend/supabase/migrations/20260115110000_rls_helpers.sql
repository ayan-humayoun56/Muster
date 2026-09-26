-- =============================================================================
-- Muster — 011: authorization helper functions
-- =============================================================================
-- These functions are the single source of truth for "who may see what". Every
-- RLS policy calls them rather than re-implementing the rules inline, because a
-- dozen hand-written policy expressions drift apart and one of them leaks.
--
-- Design notes
--   * SECURITY DEFINER so they can read organization_members / employees without
--     recursing through those tables' own RLS policies. Without this, a policy on
--     employees that consults organization_members (which has RLS) would recurse.
--   * `set search_path = ''` with fully-qualified names, so a caller cannot
--     hijack resolution by placing a rogue object earlier in the path.
--   * STABLE, not VOLATILE: within a single statement the planner may call these
--     once and reuse the result.
--   * Unauthenticated callers get false everywhere. auth.uid() is NULL without a
--     session, and every function is written so NULL propagates to "denied".
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Platform administration
-- -----------------------------------------------------------------------------
-- Membership role PLATFORM_SUPER_ADMIN is deliberately NOT sufficient. A row in
-- platform_admins is also required, so the role string alone can never become a
-- global bypass.
-- -----------------------------------------------------------------------------
create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins pa where pa.user_id = auth.uid()
  );
$$;

comment on function private.is_platform_admin() is
  'True only when auth.uid() has an explicit platform_admins row. The PLATFORM_SUPER_ADMIN membership role alone grants nothing.';

-- -----------------------------------------------------------------------------
-- Organization membership
-- -----------------------------------------------------------------------------
create or replace function private.is_org_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_organization_id is not null
     and auth.uid() is not null
     and exists (
       select 1
       from public.organization_members m
       where m.organization_id = p_organization_id
         and m.user_id = auth.uid()
         and m.status = 'ACTIVE'
     );
$$;

-- True when the caller holds any of p_roles as an ACTIVE member of the tenant.
create or replace function private.has_org_role(
  p_organization_id uuid,
  p_roles public.membership_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_organization_id is not null
     and auth.uid() is not null
     and exists (
       select 1
       from public.organization_members m
       where m.organization_id = p_organization_id
         and m.user_id = auth.uid()
         and m.status = 'ACTIVE'
         and m.role = any (p_roles)
     );
$$;

-- ORG_ADMIN: full control of tenant configuration and membership.
create or replace function private.is_org_admin(p_organization_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_org_role(p_organization_id, array['ORGANIZATION_ADMIN']::public.membership_role[]);
$$;

-- HR_ADMIN: people operations, including salary and attendance corrections.
-- Deliberately a separate predicate from is_org_admin so HR powers can be granted
-- without also granting membership and billing administration.
create or replace function private.is_hr_or_org_admin(p_organization_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_org_role(
    p_organization_id,
    array['ORGANIZATION_ADMIN','HR_ADMIN']::public.membership_role[]
  );
$$;

-- Managers: any role that carries a reporting line.
create or replace function private.is_manager(p_organization_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_org_role(
    p_organization_id,
    array['ORGANIZATION_ADMIN','HR_ADMIN','MANAGER']::public.membership_role[]
  );
$$;

-- -----------------------------------------------------------------------------
-- Employee identity resolution
-- -----------------------------------------------------------------------------
-- auth.users -> user_profiles -> employees, per the documented identity model.
-- Returns NULL when the caller has no employee record in that tenant, which is a
-- legitimate state (an org admin who is not on the payroll).
-- -----------------------------------------------------------------------------
create or replace function private.current_employee_id(p_organization_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id
  from public.employees e
  where e.organization_id = p_organization_id
    and e.user_id = auth.uid()
    and e.deleted_at is null;
$$;

-- -----------------------------------------------------------------------------
-- Reporting tree
-- -----------------------------------------------------------------------------
-- The documented scope model: a manager's reach is their reporting tree, not the
-- whole organization. Traversal is depth-capped and cycle-guarded by a path array
-- so a corrupted manager chain cannot hang a query.
-- -----------------------------------------------------------------------------
create or replace function private.is_in_reporting_tree(
  p_organization_id uuid,
  p_manager_employee_id uuid,
  p_employee_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with recursive tree as (
    select e.id, e.manager_employee_id, 1 as depth, array[e.id] as visited
    from public.employees e
    where e.organization_id = p_organization_id
      and e.manager_employee_id = p_manager_employee_id

    union all

    select c.id, c.manager_employee_id, t.depth + 1, t.visited || c.id
    from public.employees c
    join tree t on c.manager_employee_id = t.id
    where c.organization_id = p_organization_id
      and t.depth < 32
      and not c.id = any (t.visited)
  )
  select p_employee_id is not null
     and p_manager_employee_id is not null
     and exists (select 1 from tree where id = p_employee_id);
$$;

-- -----------------------------------------------------------------------------
-- Core employee-scope predicate
-- -----------------------------------------------------------------------------
-- Admins see everyone in their tenant; everyone else sees themselves and their
-- own reporting tree. This is the predicate used by every employee-scoped table.
-- -----------------------------------------------------------------------------
create or replace function private.can_access_employee(
  p_organization_id uuid,
  p_employee_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    private.is_platform_admin()
    or (
      p_organization_id is not null
      and p_employee_id is not null
      and private.is_hr_or_org_admin(p_organization_id)
    )
    or (
      p_organization_id is not null
      and p_employee_id is not null
      and private.current_employee_id(p_organization_id) = p_employee_id
    )
    or (
      p_organization_id is not null
      and p_employee_id is not null
      and private.is_in_reporting_tree(
        p_organization_id,
        private.current_employee_id(p_organization_id),
        p_employee_id
      )
    );
$$;

comment on function private.can_access_employee(uuid, uuid) is
  'Employee-level scope: self, own reporting tree, or tenant HR/org admin. Used by employee-scoped RLS policies.';

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
-- Only the roles that need them. EXECUTE is revoked from PUBLIC so an
-- unprivileged or anonymous caller cannot probe these functions.
-- -----------------------------------------------------------------------------
revoke all on function private.is_platform_admin() from public;
revoke all on function private.is_org_member(uuid) from public;
revoke all on function private.has_org_role(uuid, public.membership_role[]) from public;
revoke all on function private.is_org_admin(uuid) from public;
revoke all on function private.is_hr_or_org_admin(uuid) from public;
revoke all on function private.is_manager(uuid) from public;
revoke all on function private.current_employee_id(uuid) from public;
revoke all on function private.is_in_reporting_tree(uuid, uuid, uuid) from public;
revoke all on function private.can_access_employee(uuid, uuid) from public;

grant execute on function private.is_platform_admin() to authenticated, service_role;
grant execute on function private.is_org_member(uuid) to authenticated, service_role;
grant execute on function private.has_org_role(uuid, public.membership_role[]) to authenticated, service_role;
grant execute on function private.is_org_admin(uuid) to authenticated, service_role;
grant execute on function private.is_hr_or_org_admin(uuid) to authenticated, service_role;
grant execute on function private.is_manager(uuid) to authenticated, service_role;
grant execute on function private.current_employee_id(uuid) to authenticated, service_role;
grant execute on function private.is_in_reporting_tree(uuid, uuid, uuid) to authenticated, service_role;
grant execute on function private.can_access_employee(uuid, uuid) to authenticated, service_role;
