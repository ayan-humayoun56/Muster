# Roles and permissions

How Muster decides what a person may be **offered**, and why that is not the same question as what
they may **read**.

- Sign-in, sessions and route gates: [auth.md](./auth.md)
- Policies, tables and constraints: [Database Reference.md](./Database%20Reference.md)

---

## 1. The distinction that governs everything else

Muster has two authorization layers, and conflating them is the most common way this kind of system
goes wrong.

| Layer | Question | Mechanism | Can be wrong safely? |
| --- | --- | --- | --- |
| **Application** | What should this person be *offered*? | The permission matrix, in TypeScript | Yes — the failure is a control that fails |
| **Database** | What may this person *read or write*? | Row Level Security, in Postgres | No — this is the boundary |

Permissions are a **UX model**. A hidden button is not a control: anyone can post to a Server Action
regardless of what the interface renders. Every action therefore re-checks server-side, and RLS
refuses the row even if it did not.

This yields two rules, both load-bearing:

1. **Where the matrix is broader than the policies, the policies win.** The interface may show a
   control that then fails. The fix is to narrow the matrix or discuss the policy — never to loosen
   a policy so a control renders.
2. **Where the matrix is narrower than the policies, the user is merely not offered the
   capability.** That is the safe direction to be wrong in, and it is the direction most of the
   conservative entries below take.

## 2. Roles

Five roles, defined in `client/src/features/authorization/lib/roles.ts` and mirrored by
`public.app_role` in the database.

| Role | Scope |
| --- | --- |
| `EMPLOYEE` | Own records only. The baseline for any active member. |
| `MANAGER` | Supervisory. Reaches their own reporting tree, never the whole tenant. |
| `HR_ADMIN` | Workforce and compensation administration across the tenant. No organization settings. |
| `ORGANIZATION_ADMIN` | Full control of one tenant, including membership and settings. |
| `PLATFORM_SUPER_ADMIN` | Platform operations. Requires a second factor — see §5. |

### Platform administration is two-factor

Holding the role string confers **nothing**. `resolvePermissions` grants the full set only when the
user *also* has a matching row in `platform_admins`:

```text
role = PLATFORM_SUPER_ADMIN   AND   platform_admins row exists   →   every permission
role = PLATFORM_SUPER_ADMIN   AND   no such row                  →   MEMBERSHIP_BASELINE
```

The database enforces the same rule independently. A stray or stale role value therefore cannot
grant platform scope on its own.

`ORGANIZATION_ADMIN` deliberately **cannot** grant platform scope to anyone, including themselves.
The database enforces the same restriction on writes to `organization_members`.

## 3. The permission matrix

33 permissions. The single source is `ROLE_PERMISSIONS` in
`client/src/features/authorization/lib/role-permissions.ts`; navigation, route guards and the user
menu all read it rather than comparing role strings.

| Permission | Employee | Manager | HR admin | Org admin | Platform |
| --- | :-: | :-: | :-: | :-: | :-: |
| `employees.view` | | ✓ | ✓ | ✓ | ✓ |
| `employees.create` | | | ✓ | ✓ | ✓ |
| `employees.update` | | | ✓ | ✓ | ✓ |
| `employees.archive` | | | ✓ | ✓ | ✓ |
| `attendance.view_self` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `attendance.create_self` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `attendance.view_team` | | ✓ | ✓ | ✓ | ✓ |
| `attendance.view_all` | | | ✓ | ✓ | ✓ |
| `attendance.correct` | | ✓ | ✓ | ✓ | ✓ |
| `tasks.view_self` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `tasks.create` | | ✓ | ✓ | ✓ | ✓ |
| `tasks.update` | | ✓ | ✓ | ✓ | ✓ |
| `tasks.assign` | | ✓ | ✓ | ✓ | ✓ |
| `tasks.approve` | | ✓ | ✓ | ✓ | ✓ |
| `tasks.view_team` | | ✓ | ✓ | ✓ | ✓ |
| `tasks.view_all` | | ✓ | ✓ | ✓ | ✓ |
| `leave.view_self` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `leave.view_team` | | ✓ | ✓ | ✓ | ✓ |
| `leave.approve` | | ✓ | ✓ | ✓ | ✓ |
| `performance.view_self` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `performance.view_team` | | ✓ | ✓ | ✓ | ✓ |
| `performance.view_all` | | ✓ | ✓ | ✓ | ✓ |
| `performance.review` | | ✓ | ✓ | ✓ | ✓ |
| `salary.view` | | | ✓ | ✓ | ✓ |
| `salary.manage` | | | ✓ | ✓ | ✓ |
| `organization.manage` | | | | ✓ | ✓ |
| `branches.manage` | | | | ✓ | ✓ |
| `departments.manage` | | | | ✓ | ✓ |
| `members.manage` | | | | ✓ | ✓ |
| `audit.view` | | | ✓ | ✓ | ✓ |
| `notifications.view` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `ai.generate` | | | ✓ | ✓ | ✓ |
| `ai.view_reports` | | ✓ | ✓ | ✓ | ✓ |

### How each column was derived

Every column mirrors the predicates in
`backend/supabase/migrations/20260115110000_rls_helpers.sql`, so the interface cannot advertise a
capability the database will refuse:

- `private.is_hr_or_org_admin()` — sees every employee in the tenant.
- `private.is_manager()` — supervisory roles; reaches only their own reporting tree.
- `private.can_access_employee()` — self, own reporting tree, or tenant HR.

### Two deliberate divergences from the reference matrix

The specification's matrix marks these "Controlled" or "Limited". Both are resolved **conservatively**
here, because in each case the database is the more restrictive of the two and the specification is
explicit that RLS is not weakened to match the UI.

- **Managers get neither `salary.view` nor `audit.view`.** The implemented policies grant salary to
  self, HR and org admin only, and audit to HR, org admin and platform admin. "Controlled" is not
  "granted", so the application does not offer them either.
- **Employees get no `tasks.create`.** The reference matrix says "Limited". Task origination is not
  specified yet, so the honest answer is that an employee has no creation control rather than a
  half-defined one. Revisit when the task module defines it.

`HR_ADMIN` has no organization-administration permissions, and therefore cannot open
`/administration/organization` or `/administration/settings`. It **can** open `/team`, which is
guarded on supervisory *scope* permissions rather than on administration ones.

## 4. Consuming the matrix

```ts
// Declaring intent, not comparing role strings.
if (hasPermission(context.permissions, "salary.manage")) { … }

// Several at once — fails closed on an empty requirement list.
hasAllPermissions(context.permissions, ["employees.create", "employees.update"]);

// Any one of several.
hasAnyPermission(context.permissions, ["organization.manage", "members.manage"]);
```

`hasAllPermissions` with an **empty** list returns `false`. An empty requirement set means the caller
has not said what it needs, and answering "yes" would fail open.

### Three independent checks

```text
navigation      may this person see the link?      affordance
route guard     may this person open the route?    server, per request
RLS policy      may this person read the row?      the boundary
```

They answer different questions, so all three are needed. The route guards live in
`client/src/features/session/lib/guards.ts` and fail closed: a status or permission the guard does
not recognise is treated as **denied**, never as allowed.

Navigation is filtered **server-side**, so the set of links is never serialised to the browser and
then hidden in CSS. A hidden link is still in the page source.

### The guards as implemented

| Route | Guard |
| --- | --- |
| `/dashboard` | `requireAppContext` — every role |
| `/my-work/attendance`, `/my-work/tasks`, `/my-work/goals`, `/profile` | `requireAppContext` — own records, available to every member |
| `/team` | any of `attendance.view_team`, `tasks.view_team`, `performance.view_team` |
| `/people/employees` | `employees.view` |
| `/people/departments` | any of `departments.manage`, `employees.view` |
| `/operations/leave` | `leave.approve` |
| `/operations/notifications` | `notifications.view` |
| `/performance/reviews` | `performance.review` |
| `/performance/reports` | any of `ai.view_reports`, `performance.view_all` |
| `/administration/organization` | `organization.manage` |
| `/administration/settings` | any of `organization.manage`, `branches.manage`, `departments.manage` |
| `/administration/audit` | `audit.view` |

Every route in the protected area carries one, so a page cannot be reached by typing its path. The
four `/my-work` routes and the dashboard are guarded on context alone because every role holds the
capabilities they need — that is a deliberate omission, not a missing guard.

## 5. Where the two layers can disagree

Three cases, and what each one means:

| Situation | Application | Database | Reading |
| --- | --- | --- | --- |
| Matrix broader than policy | Control shown | Refused | Expected direction. Fix the matrix. |
| Matrix narrower than policy | Control hidden | Would allow | Safe. The user is not offered it. |
| Policy has no matrix entry | — | Refused | Safe. Never widens access. |

The dangerous case is the second reading of the first row: a user who is *promised* a control in the
interface and refused by the database experiences it as data loss, not as a permission error. That
is why the matrix is derived from the policies rather than written alongside them.

## 6. Data scope is not uniform across modules

The `view_self` / `view_team` / `view_all` permissions imply a shared shape. The policies do not
have one, and the difference matters when reading the matrix above.

| Module | Policy | Consequence |
| --- | --- | --- |
| Attendance | `private.can_access_employee(organization_id, employee_id)` — self, own reporting tree, or tenant HR | A manager **cannot** read the whole tenant's attendance. Hence no `attendance.view_all` for `MANAGER`. |
| Performance | `private.can_access_employee(...)`, same predicate | Same shape. |
| Tasks | `private.is_org_member(organization_id)` | Tasks are a **shared workspace**: any member reads every task in the tenant. |

So `tasks.view_all` is, for every role, a UI distinction rather than a data boundary — the policy is
already wider than the permission. That is the safe direction, but it means the task permission
should not be read as a confidentiality claim.

### One entry to decide: `performance.view_all` for `MANAGER`

`MANAGER` is granted `performance.view_all` but **not** `attendance.view_all`, while both modules
share the same `can_access_employee` predicate. As written, a manager is offered a tenant-wide
performance view that the policy will refuse outside their reporting tree — case 1 of the table in
§5, the "expected direction" that should be fixed in the matrix.

It is flagged rather than changed here, because narrowing a role's capabilities is a product
decision and not a documentation fix. The two consistent resolutions are:

- **Remove `performance.view_all` from `MANAGER`**, matching `attendance` and the policy; or
- **Keep it**, if tenant-wide performance visibility for managers is genuinely intended — in which
  case the policy is the thing that is too narrow, and that is a migration.

Until it is decided, this table records what the code does, not what it should do.

## 7. Sensitive data

Salary and employee documents are separated into their own tables so RLS can scope them tightly,
rather than living behind a column-level condition on a broadly-readable table.

`salary.view` and `salary.manage` are held only by HR, org admin and platform admin. Managers do not
receive them, and the salary policies independently restrict rows to self, HR and org admin — so
even a matrix mistake would not expose them.

## 8. Changing a role

### The grant boundary

Two rules govern who may hand out authority, and they are enforced at different layers because they
are different questions.

**Who may grant `ORGANIZATION_ADMIN`** is an application decision.
`setEmployeeRoleAction` requires `members.manage` *and* `organization.manage`, and refuses to change
a role when the acting user lacks `organization.manage`. `members.manage` is organization-admin
only, so in practice the two agree — the second check is there so a future grant of
`members.manage` to another role cannot silently become the ability to mint administrators.

**Whether an organization keeps an administrator** is a database invariant.
`private.guard_organization_admin_quorum()`, a `BEFORE UPDATE` trigger on `organization_members`,
refuses any change that would leave an organization with no active `ORGANIZATION_ADMIN`, and refuses
moving a membership between organizations.

The Server Action checks the same thing and is the layer that *cannot* be sufficient on its own: it
is a read followed by a write, so two administrators demoting each other in simultaneous requests
would both see a second administrator and both commit.

The trigger is necessary too, but it is **not sufficient by itself**, and the reason is worth being
precise about, because a plausible comment claims otherwise. Moving the check into a trigger means
it runs against the rows as the write is applied — but under READ COMMITTED, which is the default and
which nothing here overrides, each of two concurrent transactions still counts the *other*
administrator as remaining, because neither has committed when the other counts. The trigger alone
would let both commit and the invariant would still be broken.

So the guard also takes a row lock on the parent organization before counting. The second transaction
blocks there until the first commits, and the count — a separate statement, so a fresh snapshot that
includes the winner's change — then sees the truth and refuses. That ordering matters: taking the lock
and counting in one statement would share a snapshot across the wait and could still read pre-wait
state.

The trigger is `SECURITY DEFINER` on purpose. A count taken under the caller's RLS would be filtered,
would undercount, and would refuse legitimate changes — so the function reads the table as its owner.

It is `BEFORE UPDATE` only: `DELETE` is how an organization is torn down and how the seed cleans up,
and guarding those would make organizations undeletable in exchange for blocking a direct `DELETE`
that no application role has reason to issue. That gap is recorded in the migration itself rather than
left to be found.

A new organization is created with its first administrator in the same transaction
(`docs/auth.md` §2b). The quorum trigger is `BEFORE UPDATE` and does not fire on `INSERT`, so it does
not obstruct provisioning — and it should not: at that moment the organization has one administrator
and adding a second is not a demotion. Nothing in the trigger can strand a tenant, because the tenant
does not exist before that insert.

`PLATFORM_SUPER_ADMIN` is **not** tenant-assignable, and the reason is not the write being refused —
an organization administrator may already insert a membership for any user id, so declining to name
it `PLATFORM_SUPER_ADMIN` would stop nothing. The role string grants no power of its own:
`is_platform_admin()` reads the `platform_admins` allowlist, and nothing else. This is asserted
directly in `rls_policies.test.sql` rather than assumed, because a role that looks like a bypass and
is not is exactly the kind of thing a future edit "simplifies" away.

### Changing the matrix

1. Edit `ROLE_PERMISSIONS`.
2. Confirm the change against the RLS predicates. If the policies must change too, that is a new
   migration in `backend/supabase/migrations/` — never an edit to an applied one.
3. Add a test to `client/src/features/authorization/permissions.test.ts`.
4. Add or update a row in `backend/supabase/tests/rls_policies.test.sql`.

Steps 1 and 2 are the ones that get skipped, and skipping either produces a system that is
internally inconsistent in a way no type checker detects: both layers compile, both pass their own
tests, and the disagreement appears as a person clicking a button that fails.

## 9. Tests

`client/src/features/authorization/permissions.test.ts` (24 assertions) covers the matrix, the
fail-closed paths, the two-factor platform rule, and the requirement that no role below org admin
holds a compensation permission. `backend/supabase/tests/rls_policies.test.sql` covers the policies
themselves — 154 assertions across tenant isolation, every exposed table, the admin quorum, the
platform-role boundary, and the onboarding function's grants, validation, atomicity and employee
separation.
