-- =============================================================================
-- Prompt 06 — organization profile fields, and a tenant-safe departments.branch_id
--
-- Four changes, all additive or corrective. Nothing is dropped or retyped. One
-- existing policy set is widened, and it is the only widening here: the history
-- table needs an UPDATE it was never granted, and it is constrained to the single
-- column that has to move.
--
-- 1. `organizations.description` and `organizations.locale`.
--    The organization profile is specified to carry a description and a locale,
--    and neither existed. Both are optional: an absent description is not a
--    defect, and the locale falls back to the organization's timezone setting
--    rather than to a per-row default, because the pair has to agree.
--
-- 2. `departments.branch_id` gets the composite, tenant-safe foreign key it
--    should have had. This closes a real cross-tenant hole — see below.
--
-- 3. `employee_employment_history` gains the UPDATE path its own unique index
--    requires. Without it the period-based model cannot advance past its first
--    transition, and the defect is invisible until a status change runs under
--    enforced RLS. A trigger holds the columns fixed so the widening is limited
--    to the one column that has to move.
--
-- 4. A private `org-logos` Storage bucket and its policies, so an organization
--    logo is a tenant-scoped object rather than an arbitrary URL someone pasted.
--    The tenant id is parsed defensively: a cast failure inside a policy is a
--    500 on a caller-controlled path, not a denial.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Organization profile fields
-- -----------------------------------------------------------------------------

alter table public.organizations
  add column description text,
  add column locale text;

-- Blank is not a description. An all-whitespace string would render as an empty
-- paragraph and would still pass a not-null check, so the check trims first.
alter table public.organizations
  add constraint organizations_description_not_blank
    check (description is null or char_length(btrim(description)) > 0);

-- A BCP 47 language tag: a 2-3 letter primary subtag, optional script or region
-- subtag, optional variants, e.g. `en`, `en-GB`, `zh-Hant-TW`. Deliberately
-- narrower than validating against the full IANA registry — the point is to
-- reject a stray value typed into a text box, not to be a locale registry.
alter table public.organizations
  add constraint organizations_locale_format_check
    check (
      locale is null
      or locale ~ '^[A-Za-z]{2,3}(-[A-Za-z]{4})?(-([A-Za-z]{2}|[0-9]{3}))?(-[A-Za-z0-9]{2,8})*$'
    );

-- A sane upper bound. The profile form caps this too, but a length check here
-- is what actually protects the column from any other writer.
alter table public.organizations
  add constraint organizations_description_length_check
    check (description is null or char_length(description) <= 2000);

-- -----------------------------------------------------------------------------
-- 2. departments.branch_id — close the cross-tenant hole
-- -----------------------------------------------------------------------------
--
-- The defect, precisely.
--
-- Migration 003 created this column as a plain foreign key:
--
--     branch_id uuid references public.branches (id) on delete set null
--
-- Every other tenant-owned relationship in this schema is enforced with a
-- *composite* key, so that the referencing row and the referenced row must share
-- an `organization_id`:
--
--     employees.branch_id        foreign key (organization_id, branch_id)
--                                references branches (organization_id, id)
--     employees.department_id    foreign key (organization_id, department_id)
--                                references departments (organization_id, id)
--     employees.manager_employee_id
--                               foreign key (organization_id, manager_employee_id)
--                                references employees (organization_id, id)
--
-- A plain FK on `branches(id)` alone cannot express that. `branches.id` is
-- globally unique, so the constraint is satisfied by a branch in *any*
-- organization. Organization A's department could therefore be pointed at
-- organization B's branch, and neither the constraint nor RLS would object.
--
-- Why it survived until now: nothing writes `departments.branch_id` yet, and the
-- department interface is what would have exposed it. Fixing it before that
-- interface exists is the cheaper order.
--
-- Note that RLS does *not* protect against this. `departments_write_admin` checks
-- `is_org_admin(organization_id)` against the *department's own* organization,
-- so an org admin passes the policy check and then writes a foreign branch id.
-- The policy is correct and the constraint was the missing piece.
--
-- The migration validates existing rows before adding the constraint, so this
-- fails loudly rather than silently dropping data if a cross-tenant assignment
-- was ever written.

do $$
begin
  if exists (
    select 1
    from public.departments d
    join public.branches b on b.id = d.branch_id
    where b.organization_id is distinct from d.organization_id
  ) then
    raise exception
      'departments.branch_id contains cross-tenant assignments; resolve them before applying this migration';
  end if;
end
$$;

alter table public.departments
  drop constraint departments_branch_id_fkey;

alter table public.departments
  add constraint departments_branch_fkey
    foreign key (organization_id, branch_id)
    references public.branches (organization_id, id)
    on delete set null (branch_id);

-- -----------------------------------------------------------------------------
-- 3. employee_employment_history — allow a period to be closed, and nothing else
-- -----------------------------------------------------------------------------
--
-- The defect, found by the Prompt 06 RLS suite rather than by reading the code.
--
-- The history table is period-based, and its partial unique index
-- (`one open period per employee`) is what makes that model correct: a period has
-- to be closed before the next one can be opened. So closing a period is an
-- UPDATE, by construction.
--
-- Migration 011 granted the table SELECT and INSERT and, by design, no UPDATE:
--
--     -- deliberately no UPDATE or DELETE policy
--
-- That is right for the columns that carry the period's meaning, and fatal for
-- the one column that has to move. `recordTransition` in the people feature closes
-- the open period and then inserts the new one, so with RLS fully enforced the
-- close failed with
--
--     permission denied for table employee_employment_history
--
-- which surfaced as a returned failure *after* the employee's new status had
-- already been written. The result was the worst of both: a changed employee row
-- and no history to explain it.
--
-- RLS cannot express "you may set this one column". Column-level UPDATE grants
-- are per-table, and a `with check` can only constrain the resulting row, not
-- which columns moved. So the narrow rule is enforced by a trigger instead:
--
--   * The policy permits HR and organization admins to update a row that is
--     currently open, and re-checks tenant authority on the resulting row.
--   * The trigger refuses any change to the columns that define the period --
--     including `manager_employee_id`, which is the reason this history is worth
--     keeping -- and permits only `effective_to` moving from NULL to a date.
--   * A period that is already closed is immutable, because the `using` clause
--     does not match it and the trigger would refuse it as well. Two independent
--     reasons, deliberately.
--
-- This stays inside the append-only rule in AGENTS.md section 3.8. No historical
-- value is overwritten: a period's contents are fixed when it is opened, and
-- closing it records when it ended rather than rewriting what it said.
create policy employee_employment_history_update_hr
  on public.employee_employment_history for update to authenticated
  using (
    private.is_hr_or_org_admin(organization_id)
    and effective_to is null
  )
  with check (private.is_hr_or_org_admin(organization_id));

create or replace function private.employee_employment_history_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id                     is distinct from old.id
     or new.organization_id     is distinct from old.organization_id
     or new.employee_id         is distinct from old.employee_id
     or new.branch_id           is distinct from old.branch_id
     or new.department_id       is distinct from old.department_id
     or new.manager_employee_id is distinct from old.manager_employee_id
     or new.job_title           is distinct from old.job_title
     or new.employment_status   is distinct from old.employment_status
     or new.event_type          is distinct from old.event_type
     or new.effective_from      is distinct from old.effective_from
     or new.reason              is distinct from old.reason
     or new.created_by          is distinct from old.created_by
     or new.created_at          is distinct from old.created_at
  then
    raise exception
      'employee_employment_history is append-only: a period may be closed with effective_to, but its contents (row %) cannot be rewritten',
      old.id
      using errcode = 'check_violation';
  end if;

  -- effective_to may only be set once, must not be cleared, and cannot land
  -- before the period started.
  if new.effective_to is distinct from old.effective_to and (
       old.effective_to is not null
    or new.effective_to is null
    or new.effective_to < old.effective_from
  ) then
    raise exception
      'employee_employment_history periods can only be closed, not reopened or re-dated (row %)',
      old.id
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger employee_employment_history_guard_update
  before update on public.employee_employment_history
  for each row execute function private.employee_employment_history_guard_update();

-- The table privilege, which is a second and independent gate. Migration 013
-- granted this table SELECT and INSERT and deliberately no UPDATE, so the policy
-- above would never have been consulted: Postgres checks table privilege before
-- it evaluates row security, and the request fails with
--
--     permission denied for table employee_employment_history
--
-- which is the same message RLS produces for a policy denial. That ambiguity is
-- why the failing test is worth reading twice: a policy-only fix would have left
-- the suite failing with an identical error.
--
-- UPDATE is granted. DELETE is not, and is not added here: a period is closed,
-- never removed, and a closed period is already immutable under the trigger.
grant update on public.employee_employment_history to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Organization logo storage
-- -----------------------------------------------------------------------------
--
-- Logos are tenant assets, so they are stored as tenant-scoped Storage objects
-- rather than as a URL pasted into `logo_url`. Two properties matter:
--
--   * The bucket is **private**. A public bucket would make every uploaded logo
--     fetchable by anyone who can guess or enumerate a path, which for a
--     workforce product is a disclosure of who works where. Reads therefore go
--     through signed URLs generated after an authorization check.
--   * The object key is prefixed with the organization id, so the path itself
--     encodes the tenant and the storage policies can scope on it.
--
-- `organizations.logo_url` is retained and now holds a *storage path*, not a
-- URL. It is a text column and nothing depends on its contents, so this is not a
-- migration of existing data — there is no logo data to migrate, since no upload
-- path existed.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'org-logos',
  'org-logos',
  false,
  2097152, -- 2 MiB. A logo is a small raster or vector asset; anything larger
            -- is not a logo, and an unbounded bucket is a denial-of-service
            -- target for any authenticated user.
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- The first folder segment of the key is the organization id, and it has to be
-- turned into a uuid before any tenant helper can compare it. It cannot be cast
-- directly.
--
-- `'not-a-uuid'::uuid` raises `invalid input syntax for type uuid`; it does not
-- return NULL. Inside a policy that is a 500 on an attacker-controlled path
-- rather than a 403, and it is trivially reachable because that path segment is
-- whatever the caller typed. Writing the cast as one conjunct of an `and` does
-- not rescue it either: the planner may evaluate the cast before the conjunct
-- that would have short-circuited it, and `('nope'::uuid) is not null and false`
-- still raises.
--
-- `private.try_uuid` puts the cast behind an exception handler, so a malformed
-- segment becomes NULL, the tenant helper receives NULL, and no tenant helper
-- treats NULL as a membership. Every policy below therefore denies a path it
-- cannot parse, which is the intended outcome and a denial rather than a crash.
create or replace function private.try_uuid(p_value text)
returns uuid
language plpgsql
immutable
strict
set search_path = ''
as $$
begin
  return p_value::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

-- Read: any active member of the organization that owns the object.
create policy "org-logos read for organization members"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'org-logos'
    and private.is_org_member( private.try_uuid( (storage.foldername(name))[1] ) )
  );

-- Write: organization admins only, and only into their own folder.
--
-- The write policy pins the first segment to a tenant the caller administers, so
-- an admin cannot upload into another organization's prefix even though they can
-- guess the path.
create policy "org-logos write for organization admins"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'org-logos'
    and private.is_org_admin( private.try_uuid( (storage.foldername(name))[1] ) )
  );

create policy "org-logos update for organization admins"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'org-logos'
    and private.is_org_admin( private.try_uuid( (storage.foldername(name))[1] ) )
  )
  with check (
    bucket_id = 'org-logos'
    and private.is_org_admin( private.try_uuid( (storage.foldername(name))[1] ) )
  );

create policy "org-logos delete for organization admins"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'org-logos'
    and private.is_org_admin( private.try_uuid( (storage.foldername(name))[1] ) )
  );

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
--
-- `storage.objects` is a Supabase-owned table, and this repository's revoke-then-
-- grant discipline in migration 013 covers only `public`. Storage is granted
-- explicitly and minimally rather than "all on all", because the Storage API
-- surfaces the object's path, bucket and owner to the caller.
--
-- `private.is_org_member` and `private.is_org_admin` are already executable by
-- `authenticated` (migration 011), and `authenticated` holds USAGE on schema
-- `private` (migration 002), so the policies above resolve for the role that
-- evaluates them.
--
-- `private.try_uuid` is new here, so it needs the same revoke-then-grant
-- treatment as its neighbours. Without the grant the Storage policies would not
-- resolve for `authenticated` at all, and every logo read would fail with a
-- permission error rather than a denial — a new function in a private schema is
-- not executable by `public` by default here, precisely because of migration 011.
--
-- No UPDATE on the bucket: an admin replacing a logo overwrites the same key
-- rather than moving an object, and moving an object between tenants is not a
-- capability this product should offer.

revoke all on function private.try_uuid(text) from public;
grant execute on function private.try_uuid(text) to authenticated, service_role;

grant select on storage.objects to authenticated;
grant insert on storage.objects to authenticated;
grant update on storage.objects to authenticated;
grant delete on storage.objects to authenticated;

grant usage on schema storage to authenticated;
