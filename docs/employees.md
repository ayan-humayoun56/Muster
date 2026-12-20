# Employees, accounts and access

How a person becomes a Muster user, and what the four records involved actually mean.

## 1. The four things that are not the same thing

Most account bugs in this product are one of these four being confused with another.

| Record | Table | Created by | Means |
| --- | --- | --- | --- |
| **Organization** | `organizations` | The creator, at `/organization/create` | The tenant. Owns everything else. |
| **Identity** | `auth.users` | The creator, or a future invitation flow | A login that can hold a session. |
| **Membership** | `organization_members` | The creator, or an admin | Which tenant that identity may read, and as what. |
| **Employee** | `employees` | An administrator | The workforce record: job, manager, history, pay. |

They are linked by a single nullable column, `employees.user_id`. That nullability is the whole
design: the organization owns the employee record from the moment it is created, and the link to a
login is added when — and only when — there is a login to link to.

`auth.users` is deliberately **not** referenced by the business tables. A person may leave the
organization and delete their account, and their attendance, tasks and performance must survive.
`user_profiles` sits between `auth.users` and `employees` for the same reason: display identity is
not workforce identity, and coupling them would make a name change an HR event.

### Why the first administrator has no employee record

An organization cannot be administered from the inside without somebody in it, and the person who
sets the organization up is not necessarily on its payroll. So creating an organization writes the
organization, an identity and an `ORGANIZATION_ADMIN` membership, and **no `employees` row at all** —
`employees.user_id` stays null until somebody creates the record.

This is now the ordinary first-run path rather than a seed-file detail: the person who completes
`/organization/create` signs straight into a workspace with no employee record, which is exactly the
`no_employee` state below. The dashboard handles it explicitly, and the setup checklist it shows is
built from real counts, so a brand-new tenant sees what to do next instead of four empty screens.

This is why `no_employee` is a usable workspace context rather than a dead end — see
`docs/auth.md` §6. Self-scoped screens still refuse it, because attendance and goals need a record
to be about.

## 2. Account state is derived, never stored

The interface has to distinguish "has an employee record", "has a login" and "can actually sign in".
The schema already determines all three, and the derivation lives in one place:
`client/src/features/people/lib/account-state.ts`.

| `employees.user_id` | `organization_members.status` | State | Can sign in? |
| --- | --- | --- | --- |
| null | — | `not_provisioned` | No — no login exists |
| set | `INVITED` | `invited` | No — the invitation has not been completed |
| set | `ACTIVE` | `active` | Yes |
| set | `SUSPENDED` | `access_disabled` | No — the password works, every policy refuses |
| set | `REMOVED` | `access_removed` | No — history kept, tenant access gone |
| set | no membership row | `account_orphaned` | No — belongs to a different tenant |

**No `account_status` column exists, and none should.** A stored state would be a second source of
truth for a fact these two columns already determine, and it would be able to disagree with them —
the failure mode AGENTS.md §3.4 rules out. The cost is one extra read, which
`getEmployeeAccess` already performs; the benefit is that no state can be displayed that the
database does not actually hold.

Two of these are worth spelling out, because the obvious simplification is wrong:

- **`invited` is not `active`.** An account can exist, with a working password, while every policy
  refuses it because the membership is not `ACTIVE`. Showing that as "no account" would tell an
  administrator to re-invite a colleague who already has a password.
- **`access_disabled` is not `not_provisioned`.** The account still exists and the password still
  works. Suspension is withdrawn tenant access, not a deleted identity, and re-inviting is the wrong
  remedy for it — the remedy is the restore control, which is audited separately.

`account_orphaned` is returned as a state rather than raising, because a linked account with no
membership here is a real condition an administrator needs to see and fix.

## 3. Employee invitation is not available from the application

**Inviting an existing person into an existing organization** is still not available. Creating an
`auth.users` row requires the service-role key, and using it to serve a *user's* request is exactly
what AGENTS.md §2.5 and §2.7 forbid.

**Creating the first identity for a brand-new organization** is now available, at
`/organization/create`, and is the narrow exception to the rule above rather than a reversal of it.
The difference is the whole of it:

| | Employee invitation | Organization creation |
| --- | --- | --- |
| Who supplies the identity | An administrator, for a person who may not have asked to join | The person themselves, on the form, for a tenant that does not exist yet |
| What the privileged key decides | Whether an existing human is granted access to existing data | Whether a new empty tenant exists at all |
| Tenant scope | Must be derived from the caller's membership, never from the request | There is no tenant yet, so there is nothing to derive or to escape |
| Failure mode of a leak | A real person's employment and salary data | An empty organization containing one profile |

The privileged surface is one function, `public.provision_organization_with_owner`, callable only by
`service_role`, and it does exactly one thing. `client/src/lib/supabase/provisioning.ts` is the only
module in the application holding the secret key, it exports no general-purpose client, and
`client/src/lib/env-server.ts` will not load it outside a server module.

So for employee invitation the honest answer remains "not configured", and
`client/src/features/people/lib/invitation.ts` is the single place that answers it. Every account
state currently reports unavailable, and the explanation says *no email has been sent* — a screen
that reads "invitation sent" because the button existed is worse than one that admits the limit.

**What a privileged integration would look like:** a Supabase Edge Function holding the key in its
own environment, reachable only by an authenticated organization administrator, with its own rate
limiting and audit trail. Not a service-role client in the application server. Out of scope here.

Two things follow, and both are easy to get wrong:

- **Development is unaffected.** `backend/supabase/seed.sql` creates identities directly, so a local
  project has working accounts without any of this. A deployment is not "unconfigured" for that
  reason — the seed provisions the accounts that exist rather than sending invitations for them.
- **The invitation template is load-bearing, not cosmetic.** A hosted project must have
  `backend/supabase/templates/invite.html` configured, or invitation links are generated with the
  default URL and will not work. This is a deployment step, and it is asserted by
  `auth-config.test.ts`.

## 4. Provisioning an organization

A new organization is created by the person who is going to administer it, at
`/organization/create`, with no operator in the loop. The steps are unchanged from when this was an
operator task — only the caller is different:

1. Create the organization. (Inside the database function; see `docs/auth.md` §2b.)
2. Create the administrator's identity in the auth server. (The Server Action, before the function.)
3. Insert the `ORGANIZATION_ADMIN` membership, `ACTIVE`. (Inside the function.)
4. Audit `ORGANIZATION_CREATED` and `FIRST_ADMIN_ASSIGNED`. (Inside the function.)

Steps 1, 3 and 4 are one transaction, and the reason is in `docs/auth.md` §2b: every intermediate
state of four separate writes leaves a tenant that can never be administered. Step 2 cannot be in that
transaction — the auth server is outside the database — so the Server Action compensates by deleting
the identity if the function fails.

Step 3 is `ACTIVE`, not `INVITED`, and the reason is stronger now that it happens on a public form:
the owner is not being admitted to somebody else's organization, they are the reason this organization
exists. An `INVITED` owner would fail the predicates `resolveAppContext` relies on no better than a
guest, would land on `/account`, and would be told to wait for an administrator who does not exist
yet.

**No `employees` row is written.** Creating an organization does not create a person. This is the
separation §1 describes, and it is asserted in
`backend/supabase/tests/rls_policies.test.sql` — "creating an organization creates no employee
record" — so a change that quietly started writing one would fail the database suite rather than
being noticed later on a dashboard.

The organization's administrator count is protected by a database trigger rather than only by the
application — see `docs/permissions.md` §8. Provisioning that would strand an organization with no
administrator is refused by the database.

### Audit vocabulary

`audit_logs.action` is `text` on purpose, so a new event never needs a migration. That makes
naming a matter of discipline rather than a database constraint, and the list lives in
`client/src/features/people/lib/audit.ts` as a closed union so a typo in a Server Action is a
compile error. Two rules, both learned from getting it wrong once:

- **An event is named once.** `ROLE_CHANGED` and `EMPLOYEE_ROLE_CHANGED` are not two spellings of
  one event, and a reader must be able to grep a name and find every occurrence of it.
- **Both directions of a reversible transition are named separately.** A row saying "disabled" for a
  reactivation tells a reader the opposite of what happened, so restoration is `ACCOUNT_RESTORED`.

Three events are named but **not emitted from the application**, and the union is the vocabulary
rather than a claim that every member is reachable today:

| Event | Written by |
| --- | --- |
| `ORGANIZATION_CREATED`, `FIRST_ADMIN_ASSIGNED` | The onboarding function (§4) |
| `ACCOUNT_INVITED` | A future privileged invitation flow (§3) |
| `ACCOUNT_ACTIVATED` | Not written anywhere yet — see below |

That last row is the reason `ACCOUNT_ACTIVATED` is absent from the application audit path today. A
membership is invisible to the very user whose activation would change it, and GoTrue does not
change it either — the token exchange creates a session in `auth.users` and stops there, with no
trigger on `auth.users` anywhere in this repository. So the transition is genuinely somebody else's
job, and the honest place to record it is where it happens.

The organization owner is deliberately not the same case. Their membership is created `ACTIVE` by
the onboarding function, so there is no `INVITED → ACTIVE` transition to record — the organization
and its first administrator appear in the same transaction, and `FIRST_ADMIN_ASSIGNED` is the fact
worth keeping.

## 5. Removing access

Access is withdrawn with `status`, never by deleting the row, and never by removing the employee
record. The employee record is archival (`deleted_at`) precisely so that attendance, tasks and
performance stay reportable after someone leaves.

| From → to | Action | Audit |
| --- | --- | --- |
| `INVITED` → `ACTIVE` | Nobody yet (§4) — the owner is created `ACTIVE` directly | `ACCOUNT_ACTIVATED`, unwritten |
| `ACTIVE` → `SUSPENDED` | `setEmployeeAccountStatusAction` | `ACCOUNT_DISABLED` |
| `SUSPENDED` → `ACTIVE` | `setEmployeeAccountStatusAction` | `ACCOUNT_RESTORED` |

`REMOVED` is deliberately **not** settable from the interface. It is a terminal record that someone
left the organization, and an administrator typing it would end someone's access while making the
record say they had departed — a statement about a person's relationship with their employer, not a
permission toggle. `docs/permissions.md` §8 covers the role boundary alongside it.

## 6. Known limitations

- **Invitation is not implemented** (§3). The state model anticipates it; the flow does not exist.
- **Consequently, a new organization is a one-person organization.** Creating the tenant and its
  first administrator is self-service (§4), but every other way of adding a person is blocked by the
  same missing flow. The first administrator has no in-product way to bring anybody in, and
  `client/src/features/people/lib/invitation.ts` reports unavailable rather than pretending
  otherwise. This is the largest remaining gap in the account lifecycle, and it is why §3's exception
  is scoped so tightly: widening the privileged surface is the wrong fix for a missing invitation
  email.
- **The employee roster and detail screens are placeholders.** `accountState` is available on
  `EmployeeProfile` and tested, but nothing renders it yet. It is a real gap, not a finished screen.
- **The provisioning path is documented rather than automated.** There is no script in the
  repository that creates an organization and its first administrator, and no test that runs one.
  The steps are prose, which means they are not executed.
- **Delivery is not observable.** `invited` means an account was created and access granted, not
  that an email arrived. Nothing in the schema records delivery, and nothing should infer it.
- **An activated `INVITED` account is a dead end until someone provisions it.** Activation
  establishes a session and nothing more, so the person lands on `/account` with access granted and
  inactive. The account screen is the correct destination, but there is no self-service transition,
  and no reminder reaches the administrator who is able to perform it. This is the sharpest
  remaining gap in the lifecycle.
- **No session management UI.** A person cannot see or revoke their own active sessions.
- **`enable_confirmations` is off** (`config.toml`). Ownership of the mailbox is proven by receiving
  the token; which human is behind the mailbox is the organization's decision when it provisions the
  record. An organization that provisions a *personal* address has provisioned a personal account.
