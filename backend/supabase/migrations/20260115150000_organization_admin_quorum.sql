-- Prompt 06.5. Two invariants on organization membership that the application
-- enforces but the database must also hold.
--
-- Prompt 06.5 §24 requires that an organization always retains an active
-- administrator. The Server Action in `features/people/actions/access.ts` checks
-- this before writing, and that check is necessary but not sufficient: it is a
-- read followed by a write, and two administrators demoting each other in
-- simultaneous requests both read a second administrator, both conclude somebody
-- else remains, and both commit. The result is an organization nobody can
-- administer, and the only recovery is a direct database write.
--
-- The rule therefore lives in a BEFORE UPDATE trigger, where it is evaluated
-- against the rows as the write is applied. The trigger alone is still not
-- sufficient under READ COMMITTED: each concurrent transaction would count the
-- other administrator as remaining, because neither has committed. So the guard
-- also takes a row lock on the parent organization, which serializes the two,
-- and the count that follows runs against a snapshot containing the winner's
-- committed change. The application check stays, because it is what produces a
-- useful message and it is the layer that can explain *why*; the trigger and its
-- lock are what make the invariant true.
--
-- This is a new migration rather than an edit to `20260115140000`, which is
-- already applied.

-- =============================================================================
-- Guard: an organization keeps at least one active administrator
-- =============================================================================

create or replace function private.guard_organization_admin_quorum()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_remaining integer;
begin
  -- A membership belongs to the organization it was created in. Moving one is a
  -- tenant-scope mutation rather than a role change, and nothing in the product
  -- needs it: removing somebody's access is `status = 'REMOVED'`, which keeps the
  -- row and its history. Without this, an administrator who is a member of two
  -- organizations could relocate a person from one tenant's roster into the other,
  -- and the moved row would pass the `with check` clause because the writer can
  -- administer the destination too.
  if new.organization_id is distinct from old.organization_id then
    raise exception
      'organization membership cannot be moved between organizations; remove access instead'
      using errcode = 'check_violation';
  end if;

  -- Only the transition out of "an active administrator of this organization" can
  -- threaten the invariant. Everything else -- granting a role, activating a
  -- membership, editing a profile -- leaves the count at or above what it was.
  if old.role = 'ORGANIZATION_ADMIN'
     and old.status = 'ACTIVE'
     and (new.role is distinct from 'ORGANIZATION_ADMIN'
          or new.status is distinct from 'ACTIVE')
  then
    -- Serialize administrators' demotions within one organization.
    --
    -- The count below is not enough on its own. Under READ COMMITTED (the
    -- default, and what nothing in this repository overrides) two
    -- administrators demoting each other in simultaneous requests would each
    -- count the other as still an active administrator, because the other
    -- transaction has not committed -- and the other transaction is itself
    -- waiting on this guard. Both would commit and the organization would be
    -- left with no administrator, which is precisely the state this trigger
    -- exists to prevent.
    --
    -- Locking the parent organization row first closes that window. The losing
    -- transaction blocks here until the winner commits, and the count -- a
    -- separate statement, so it runs under a fresh snapshot that includes the
    -- committed demotion -- then sees the true remaining count and refuses.
    --
    -- `for update` on organizations is safe here because no other code path
    -- rewrites that row, so the lock cannot be held by a long-running
    -- unrelated transaction. It is taken before the count, never in the same
    -- statement, because a single statement would share one snapshot with the
    -- wait and could still read pre-wait state.
    perform 1
      from public.organizations o
     where o.id = old.organization_id
       for update;

    -- Count the administrators that remain, excluding the row being updated.
    -- Excluding by `user_id` rather than by the row's new values is deliberate:
    -- a predicate that compared against `new.status` would let the row count
    -- *itself*. Suspending the last active administrator sets `new.status` to
    -- 'SUSPENDED' while the stored row still reads 'ACTIVE', so the row would
    -- match its own exclusion test on the way out and the count would come back
    -- as one. Excluding identity keeps the row out of its own arithmetic for
    -- every transition.
    --
    -- A multi-row statement is still caught without any special handling. Each
    -- row's trigger runs a fresh statement snapshot that already includes the
    -- rows the same statement changed, so demoting the whole admin team in one
    -- statement reaches the last row, finds nothing left, and is refused.
    select count(*)
      into v_remaining
      from public.organization_members m
     where m.organization_id = old.organization_id
       and m.role      = 'ORGANIZATION_ADMIN'
       and m.status    = 'ACTIVE'
       and m.user_id  <> old.user_id;

    if v_remaining = 0 then
      raise exception
        'organization % must retain at least one active administrator; grant another administrator before changing this one',
        old.organization_id
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

comment on function private.guard_organization_admin_quorum() is
  'BEFORE UPDATE on organization_members. Refuses a change that would leave an organization with no active ORGANIZATION_ADMIN, and refuses moving a membership between organizations. Takes a row lock on the parent organization so that concurrent demotions serialize: under READ COMMITTED the count alone would let two administrators demote each other, since neither transaction has committed when the other counts. SECURITY DEFINER so the count is not filtered by the caller''s RLS: a filtered count would undercount and refuse legitimate changes.';

create trigger organization_members_guard_admin_quorum
  before update on public.organization_members
  for each row execute function private.guard_organization_admin_quorum();

-- DELETE is deliberately not covered.
--
-- Access is withdrawn by setting `status`, not by deleting the row, so the product
-- path never reaches a delete. The paths that do are `on delete cascade` from the
-- organization itself and the seed's cleanup, and a trigger on those would make
-- organizations impossible to delete and the database impossible to reseed -- in
-- exchange for protecting against a direct `DELETE` that no application role has
-- any reason to issue. That is a deliberate gap, recorded here rather than left to
-- be discovered.
--
-- There is no exemption for the test harness. A test that needs to demote the only
-- administrator has to promote a second one first, which is what a real
-- organization would have to do; an exemption would have meant the tests stopped
-- describing the system that ships.
