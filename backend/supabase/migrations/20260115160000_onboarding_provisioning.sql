-- =============================================================================
-- Muster — 016: self-service organization provisioning
-- =============================================================================
-- Public onboarding creates a tenant and its first administrator. That cannot be
-- expressed under the existing Row Level Security policies, and this migration
-- explains precisely why, because the reason is the design working rather than a
-- gap in it.
--
--   * `organizations` has no INSERT policy. At the moment an organization exists,
--     nobody is a member of it, so no predicate of the form "the caller is a member
--     of this organization" can be true. The only way to write that policy would be
--     to check a membership row that does not exist yet.
--
--   * `organization_members` cannot be self-inserted, and says so explicitly:
--     `with check (private.is_org_admin(organization_id) and user_id <> auth.uid())`.
--     `is_org_admin` is false for somebody who is not yet a member, and the
--     `user_id <> auth.uid()` clause refuses a self-insert even once it is not. That
--     second clause is what stops any signed-in user granting themselves
--     ORGANIZATION_ADMIN, and it is not negotiable.
--
--   * `user_profiles` has no INSERT policy either. See the correction below.
--
-- Onboarding is therefore the one legitimate operation that happens *before* the
-- caller holds any of the authority those policies test for. It cannot be performed
-- as the caller. It is performed once, here, as the server.
--
-- The correction this migration also carries: migration 012's comment above
-- `user_profiles` states that a profile "is created by a signup trigger". There is
-- no trigger on `auth.users` anywhere in this schema, and never has been — a
-- repository-wide search for `handle_new_user` or `on auth.users` returns nothing.
-- The claim was wrong, and it was wrong in a way that mattered: it described a
-- mechanism that does not exist, which would have led the next person to believe
-- profile creation was handled. It is not. Until this migration, a profile existed
-- only for users provisioned by a server context.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- provision_organization_with_owner
-- -----------------------------------------------------------------------------
-- Creates the organization, the owner's profile, the owner's membership and the
-- audit evidence, in one transaction.
--
-- WHY A FUNCTION AND NOT FOUR SEPARATE WRITES FROM THE SERVER ACTION
--
-- A server action using the secret client would issue four PostgREST requests, and
-- nothing in the database would tie them together. Every intermediate state would
-- be reachable, and each is worse than a clean failure:
--
--   * organization written, profile failed
--       -> a tenant exists with an owner who can never sign in to it. There is no
--          owner, so nobody can administer it, and no interface exists to repair it.
--   * organization and profile written, membership failed
--       -> the same dead tenant, plus a profile for a user with no access.
--   * membership written, audit failed
--       -> a tenant exists with no evidence of who created it. For the table whose
--          entire purpose is accountability, that is the worst outcome of the four.
--
-- Inside one function those states do not exist. A failure rolls the whole thing
-- back, and the only residue the caller must clean up is the auth identity it
-- created outside the database — an inert record with no access to anything.
--
-- WHY IT LIVES IN `public` RATHER THAN `private`
--
-- `private` is deliberately not exposed through PostgREST, so a function there
-- cannot be called over the API at all — not even with the secret key. The server
-- has to reach this function through PostgREST, so it has to live in an exposed
-- schema. What protects it is the grant block below, not its location: EXECUTE is
-- revoked from PUBLIC (which every function gets by default) and from `anon` and
-- `authenticated`, and granted only to `service_role`.
--
-- `anon` is the role that matters most. The secret key is what the server uses, and
-- the publishable key is public, so an unauthenticated attacker holding only the
-- publishable key would be `anon`. With EXECUTE revoked from `anon` this function
-- is unreachable from the browser entirely, which is the property that makes it
-- safe to be in a public schema.
--
-- SECURITY DEFINER runs as the function owner, which is the role that created it
-- (the migration role) and which owns these tables — so RLS does not apply to the
-- inserts below. That is the intent and the reason this function is worth auditing
-- carefully. `set search_path = ''` removes the ambient search path so that no
-- object resolution inside the body can be redirected to a schema an attacker
-- controls; every reference is fully qualified.
create or replace function public.provision_organization_with_owner(
  p_owner_user_id uuid,
  p_organization_name text,
  p_organization_slug text,
  p_timezone text,
  p_owner_full_name text
)
returns table (
  organization_id uuid,
  slug text,
  name text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_organization_id uuid;
  v_slug text;
  v_name text;
begin
  -- -----------------------------------------------------------------------------
  -- Validate again, at the boundary that matters
  -- -----------------------------------------------------------------------------
  -- The server action validates with Zod before calling, and that validation is
  -- real. It is duplicated here because this function is the only thing standing
  -- between a validated request and four inserts, and a check that exists in
  -- application code can be bypassed by a future caller that uses a different
  -- validator. The database re-checks, cheaply, because here the cost of a bad row
  -- is permanent.
  if p_owner_user_id is null then
    raise exception 'muster:missing_owner' using errcode = '22004';
  end if;

  if p_organization_name is null or char_length(btrim(p_organization_name)) = 0 then
    raise exception 'muster:invalid_name' using errcode = '22023';
  end if;

  if char_length(btrim(p_organization_name)) > 120 then
    raise exception 'muster:invalid_name' using errcode = '22023';
  end if;

  -- The slug is the tenant's public address, so it is validated rather than
  -- trusted. The pattern is the same one the `organizations_slug_format_check`
  -- constraint enforces, kept here so an unusable slug produces the function's own
  -- message instead of a constraint name in a server log.
  if p_organization_slug is null
     or p_organization_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or char_length(p_organization_slug) < 2
     or char_length(p_organization_slug) > 63 then
    raise exception 'muster:invalid_slug' using errcode = '22023';
  end if;

  if p_timezone is null
     or p_timezone !~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)+$' then
    raise exception 'muster:invalid_timezone' using errcode = '22023';
  end if;

  if p_owner_full_name is null or char_length(btrim(p_owner_full_name)) = 0 then
    raise exception 'muster:invalid_owner_name' using errcode = '22023';
  end if;

  v_slug := lower(btrim(p_organization_slug));
  v_name := btrim(p_organization_name);

  -- -----------------------------------------------------------------------------
  -- Pre-check the slug, for a message a person can act on
  -- -----------------------------------------------------------------------------
  -- This does not make the unique index redundant and is not a substitute for it.
  -- Two people can submit the same slug at the same moment; both pre-checks pass and
  -- exactly one insert commits. The `unique_violation` handler in the server action
  -- is what resolves that race, and it is the reason the caller can be told "that
  -- URL is taken" in both the ordinary case and the simultaneous one. The pre-check
  -- exists to give the common case a clear error without depending on the caller
  -- parsing a constraint name out of a driver error.
  -- `organizations.slug` is qualified rather than written as a bare `slug`, because of a
  -- collision that is not visible at the call site. A `returns table (... slug text
  -- ...)` clause makes `slug` a plpgsql variable for the entire function body, and a
  -- plpgsql variable sharing a name with a column of a relation in `FROM` makes the
  -- reference *ambiguous* — PostgreSQL refuses it rather than preferring either one.
  -- The bare form therefore applies cleanly and then fails on every call, at runtime,
  -- with `column reference "slug" is ambiguous`. Qualifying the column settles the
  -- collision and leaves the returned column names, which are part of the contract with
  -- the server action, unchanged.
  if exists (select 1 from public.organizations where lower(organizations.slug) = v_slug) then
    raise exception 'muster:slug_taken' using errcode = 'P0001';
  end if;

  -- -----------------------------------------------------------------------------
  -- Organization
  -- -----------------------------------------------------------------------------
  -- `status` and `default_currency` are left to their schema defaults. A new tenant
  -- is ACTIVE and denominated in USD, and neither is a fact the signup form
  -- collected — the form asks for name, slug and timezone because those are the
  -- three fields the schema actually requires, and inventing questions to fill
  -- columns the product does not yet use is how onboarding starts collecting data
  -- nobody asked for.
  insert into public.organizations (name, slug, timezone)
  values (v_name, v_slug, p_timezone)
  returning id into v_organization_id;

  -- -----------------------------------------------------------------------------
  -- Profile
  -- -----------------------------------------------------------------------------
  -- The owner's application profile. No credential material: the password lives in
  -- `auth.users` and is set through the auth server, never here. `user_profiles`
  -- has a single `full_name` column, so the two name fields the form collects are
  -- joined before they arrive.
  insert into public.user_profiles (id, full_name)
  values (p_owner_user_id, btrim(p_owner_full_name))
  on conflict (id) do nothing;

  -- `on conflict do nothing` rather than a bare insert, and the reason is not
  -- defensiveness for its own sake: onboarding is the only path that creates a
  -- profile today, but a profile is the natural target of a future `handle_new_user`
  -- trigger, and this function must keep working if one is added. Without the
  -- clause, introducing that trigger would make every signup fail on a duplicate
  -- key — the kind of breakage that is discovered by users rather than by tests.

  -- -----------------------------------------------------------------------------
  -- Membership — the first administrator
  -- -----------------------------------------------------------------------------
  -- `ACTIVE`, not `INVITED`. The owner is not being admitted to somebody else's
  -- organization; they are the reason this organization exists, and they are already
  -- verified by the fact that they proved control of the email address during
  -- verification. An `INVITED` owner would pass the RLS predicates that
  -- `resolveAppContext` relies on no better than a guest, would land on the account
  -- screen, and would be told to wait for an administrator who does not exist yet —
  -- the same circular dependency this migration exists to close.
  insert into public.organization_members (organization_id, user_id, role, status)
  values (v_organization_id, p_owner_user_id, 'ORGANIZATION_ADMIN', 'ACTIVE');

  -- Deliberately no row in `platform_admins`. That table is a cross-tenant
  -- allowlist, and creating an organization is not a reason to grant visibility of
  -- other organizations. The owner has an ADMIN membership in exactly one tenant,
  -- which is what they were promised.

  -- -----------------------------------------------------------------------------
  -- Audit
  -- -----------------------------------------------------------------------------
  -- Two rows, because two distinct things happened. `ORGANIZATION_CREATED` records
  -- the tenant's existence; `FIRST_ADMIN_ASSIGNED` records the authority that
  -- accompanies it, and is the row an auditor looks for when asking "who had admin
  -- here first". Collapsing them into one would make the second question
  -- unanswerable after the fact.
  --
  -- The actor is the owner: they are the agent, even though the server performed
  -- the write. Recording `null` would be a way of dodging that, and it would make
  -- the first row of every tenant's audit log unattributed.
  --
  -- `metadata` carries no personal data. Audit rows are readable by every
  -- organization and HR administrator in the tenant, which is a wider audience than
  -- most HR fields, so the owner's name and email are deliberately absent. `slug` is
  -- public — it is in the organization's own address.
  insert into public.audit_logs (
    organization_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata
  )
  values (
    v_organization_id,
    p_owner_user_id,
    'ORGANIZATION_ADMIN',
    'ORGANIZATION_CREATED',
    'organization',
    v_organization_id,
    jsonb_build_object('slug', v_slug, 'timezone', p_timezone)
  );

  insert into public.audit_logs (
    organization_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata
  )
  values (
    v_organization_id,
    p_owner_user_id,
    'ORGANIZATION_ADMIN',
    'FIRST_ADMIN_ASSIGNED',
    'organization_member',
    p_owner_user_id,
    jsonb_build_object('role', 'ORGANIZATION_ADMIN', 'method', 'self_service_signup')
  );

  return query select v_organization_id, v_slug, v_name;
end;
$$;

comment on function public.provision_organization_with_owner(
  uuid, text, text, text, text
) is
  'Self-service onboarding: creates an organization, the owner profile, the owner membership as ACTIVE ORGANIZATION_ADMIN, and the ORGANIZATION_CREATED / FIRST_ADMIN_ASSIGNED audit rows, in one transaction. Callable only by service_role. Exists because the RLS policies cannot admit a tenant that has no members yet; it is deliberately the only privileged write path in the application.';

-- -----------------------------------------------------------------------------
-- Grants — the actual security boundary for this function
-- -----------------------------------------------------------------------------
-- New functions are executable by PUBLIC by default. That default is the whole
-- risk here: without these revokes the function would be callable by `anon` with
-- nothing but the publishable key, and "publishable key" is a value that ships to
-- every browser. Revoking from PUBLIC, `anon` and `authenticated` and granting only
-- to `service_role` is what makes it unreachable from a client.
revoke all on function public.provision_organization_with_owner(
  uuid, text, text, text, text
) from public;
revoke all on function public.provision_organization_with_owner(
  uuid, text, text, text, text
) from anon;
revoke all on function public.provision_organization_with_owner(
  uuid, text, text, text, text
) from authenticated;

grant execute on function public.provision_organization_with_owner(
  uuid, text, text, text, text
) to service_role;

-- -----------------------------------------------------------------------------
-- Table comments, correcting a claim that was never true
-- -----------------------------------------------------------------------------
comment on table public.user_profiles is
  'Application profile for an authenticated identity: full_name, avatar_url, phone. No credential material. Rows are written by trusted server paths only (self-service provisioning in migration 016, and privileged invitation flows) because the table has no INSERT policy for ordinary users.';

comment on table public.organizations is
  'The tenant root. There is no INSERT policy: an organization cannot be admitted by the RLS predicates that guard everything else, because at creation time it has no members. Self-service creation goes through public.provision_organization_with_owner, which is callable only by service_role.';
