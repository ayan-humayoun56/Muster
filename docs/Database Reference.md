# **MUSTER**

## **Database Reference**

**Product:** Muster
**Document Type:** Technical Reference
**Version:** 1.0
**Status:** Implemented
**Engine:** PostgreSQL 15+ on Supabase
**Applies to:** `backend/supabase/migrations/`, `backend/supabase/tests/`, `backend/supabase/seed.sql`

---

# **1\. Purpose**

This document describes the database that exists in the repository: what the tables mean, how tenancy
and authorization are enforced, and how to apply, seed and test the schema.

It is a description of the implementation, not a requirements document. Where the implementation and
the PRD, FRD, TRD or System Architecture Document disagree, those documents win — fix the
implementation or report the conflict rather than redesigning silently.

---

# **2\. Governing principles**

> **The database is the source of truth. The server enforces business rules. The UI makes those
> rules usable. AI interprets authorized data; it does not become the source of truth.**

Concretely, this schema is built so that:

- A critical business rule cannot be satisfied by hiding a UI control.
- Tenant scope is derived from the authenticated session, never from a client-supplied
  `organization_id` or `employee_id`.
- History is appended, not overwritten. Attendance corrections, employment history, task activity
  and the audit log are append-oriented by design.
- Employee records are archived, never hard-deleted, so attendance, task and performance history
  survives a departure.
- Organization-specific policy — work hours, grace periods, thresholds, KPI definitions — is tenant
  data stored in tables, never constants in application code.

---

# **3\. Layout**

| Path | Purpose |
| --- | --- |
| `backend/supabase/config.toml` | Supabase local configuration. Points at `./seed.sql`. |
| `backend/supabase/migrations/` | Ordered SQL migrations. The only way the schema changes. |
| `backend/supabase/seed.sql` | Fictional development fixture. Never run in a real environment. |
| `backend/supabase/tests/` | pgTAP RLS and tenant-isolation suite. |
| `backend/supabase/types/database.types.ts` | Generated TypeScript types for the schema. |

---

# **4\. Migrations**

Thirteen migrations, applied in filename order. Never edit an applied migration; add a new one.

| File | Contents |
| --- | --- |
| `20260115010000_extensions_and_enums.sql` | `pgcrypto`, `pg_trgm`, and 23 domain enums. |
| `20260115020000_organizations_and_membership.sql` | `private` schema, `organizations`, `platform_admins`, `organization_members`. |
| `20260115030000_profiles_branches_departments.sql` | `user_profiles`, `branches`, `departments`. |
| `20260115040000_employees_and_history.sql` | `employees`, `employee_employment_history`. |
| `20260115050000_attendance.sql` | `attendance_settings`, `attendance_events`, `attendance_records`, `attendance_corrections`. |
| `20260115060000_tasks.sql` | `tasks`, `task_assignments`, `task_submissions`, `task_comments`, `task_dependencies`, `task_activity`. |
| `20260115070000_performance.sql` | `kpis`, `goals`, `employee_kpis`, `feedback`, `performance_reviews`, `performance_reports`. |
| `20260115080000_leave_salary_development.sql` | `leave_types`, `leave_requests`, `salary_records`, `promotions`, `training_records`, `certifications`. |
| `20260115090000_notifications_audit_files.sql` | `notifications`, `notification_preferences`, `files`, `task_submission_files`, `audit_logs`. |
| `20260115100000_ai.sql` | `ai_analysis_runs`, `ai_usage`. |
| `20260115110000_rls_helpers.sql` | Authorization functions in the `private` schema. |
| `20260115120000_rls_policies.sql` | Row level security and the policies. |
| `20260115130000_grants.sql` | Table and default privileges. |
| `20260115140000_organization_profile_and_logos.sql` | Organization description and locale, tenant-safe `departments.branch_id`, the `org-logos` bucket, `private.try_uuid`, and the append-only guard on `employee_employment_history`. |
| `20260115150000_organization_admin_quorum.sql` | The `BEFORE UPDATE` guard keeping at least one active administrator per organization, and refusing to move a membership between organizations. |

Order matters. Schema first, then helper functions, then policies, then grants — a policy cannot
reference a function that does not exist yet, and a grant cannot be relied upon until the policy
that enforces it is in place.

`15140000` and `15150000` are both newer than that sequence and independent of it. `15150000`
exists because the last-active-administrator rule was enforced only in the application, and an
application check is a read followed by a write: two administrators demoting each other in
simultaneous requests would both see a second administrator and both commit. Only a trigger is
evaluated against the rows as the write is applied.

## **4.1 Applying the schema**

```bash
supabase db reset          # drop, re-apply every migration, then load seed.sql
supabase db push           # apply pending migrations to the linked project
```

`supabase db reset` is the correct local workflow: it proves the migrations apply from empty in
order, and it reloads the fixture.

---

# **5\. Tenancy model**

Every tenant-owned table carries a non-null `organization_id`. There is no global table holding
business data, and no table where `organization_id` is optional.

Two mechanisms enforce isolation, and they are independent on purpose:

1. **Composite foreign keys.** Cross-tenant references are structurally impossible. A child row
   carries its own `organization_id`, and its foreign key is declared against
   `(organization_id, id)` on the parent rather than `id` alone. A row cannot reference a parent in
   another tenant even if application code asks it to. Every tenant table also declares
   `unique (organization_id, id)` so this composite key is a valid target.
2. **Row level security.** Even a correct query returns only the caller's rows. RLS is the
   boundary that holds when application code is wrong.

Schema statistics: **37 tables**, **115 foreign keys**, **103 check constraints**, **147 indexes**
(72 unique), **23 enums**.

---

# **6\. Identity model**

Three separate concerns, deliberately not collapsed:

```text
auth.users        one login            owned by Supabase GoTrue
     │  id
     ▼
user_profiles     display name, phone  profile data, not employment
     │  id (same uuid)
     ▼
employees         job, branch, dept    employment, per tenant
```

Consequences that matter:

- `employees.user_id` is **nullable**. An employee record does not require a login, so HR can onboard
  someone before they ever sign in. Two seeded employees have no `user_id` at all.
- A user may belong to several organizations, with a different role in each. The same person can be
  an admin in one clinic and an employee in another.
- Employment is per tenant. A person leaving one organization does not delete their `auth.users` row
  or their history in other organizations.
- The acting employee for authorization is always resolved from the session via
  `private.current_employee_id(organization_id)`. A client-supplied employee id is never trusted.

## **6.1 Employee archival**

`employees.deleted_at` marks an archival. The row survives so attendance, task and performance
history stays queryable, which is why employees are never hard-deleted. Archival requires a
non-active employment status, and a terminated employee must carry a termination date — the two
are tied together by a check constraint so neither can be set without the other.

---

# **7\. Schema overview**

## **7.1 Identity and tenancy**

| Table | Purpose |
| --- | --- |
| `organizations` | Tenant root. Timezone and default currency are per tenant. |
| `organization_members` | Which user holds which role in which tenant. Unique per `(organization_id, user_id)`. |
| `platform_admins` | Explicit allowlist of cross-tenant operators. Empty role alone grants nothing. |
| `user_profiles` | Display name and contact details, keyed by `auth.users.id`. |
| `branches` | Physical locations within a tenant. |
| `departments` | Reporting units. `manager_employee_id` is a nullable FK to `employees`. |
| `employees` | The person. 20 columns: identity, job, status, reporting line, archival. |
| `employee_employment_history` | Append-only record of status, title and reporting changes. |

## **7.2 Attendance**

| Table | Purpose |
| --- | --- |
| `attendance_settings` | Work hours, working days, grace period, late and half-day thresholds, minimum work minutes. **This is tenant data, not code.** |
| `attendance_events` | Raw punches from devices and APIs. Immutable. Written only by the server. |
| `attendance_records` | The derived daily record the application reads. |
| `attendance_corrections` | Amendments, holding original value, corrected value, actor and reason. |

`attendance_records` is a derived projection, not the source of truth — `attendance_events` is. A
correction never rewrites the original: it appends a row to `attendance_corrections` recording what
the value was, what it became, who asked, who approved, and why. The approver must differ from the
requester, enforced by check constraint.

## **7.3 Tasks**

| Table | Purpose |
| --- | --- |
| `tasks` | The task itself: scope, priority, frequency, dates, approval requirement. |
| `task_assignments` | Who is assigned. |
| `task_submissions` | Evidence of completion with a review outcome. |
| `task_submission_files` | Join table attaching files to a submission. |
| `task_comments` | Discussion on a task. |
| `task_dependencies` | Task-to-task ordering. |
| `task_activity` | Append-only event log: created, assigned, approved, completed. |

Attachments are a join table rather than a `uuid[]` column on purpose: an array of ids cannot carry
a foreign key, so it cannot be tenant-scoped and cannot cascade on delete. `task_activity` is
append-only, with no update or delete policy and no client grant.

## **7.4 Performance**

| Table | Purpose |
| --- | --- |
| `kpis` | Tenant KPI catalogue. Separate from assignments so a new KPI never requires touching employee rows. |
| `goals` | Per-employee goals with a status and progress. |
| `employee_kpis` | One measurement per employee, per KPI, per period. |
| `feedback` | Praise and constructive feedback, with a visibility scope. |
| `performance_reviews` | Review cycles. A reviewer may not review themselves. |
| `performance_reports` | Finalized report output. |

## **7.5 Leave, compensation and development**

| Table | Purpose |
| --- | --- |
| `leave_types` | Tenant leave catalogue: paid flag, annual quota, approval requirement. |
| `leave_requests` | Requests with a review outcome. Self-approval is impossible. |
| `salary_records` | Effective-dated compensation. One open record per employee at a time. |
| `promotions` | Title and department changes. |
| `training_records` | Courses and completion. |
| `certifications` | Credentials with optional expiry. |

Salary is deliberately a separate table from `employees` so RLS can scope it tightly: an employee
reads their own salary, HR and org admins read the tenant's, and **a manager cannot read a report's
salary despite having supervisory authority over them**.

## **7.6 Notifications, files and audit**

| Table | Purpose |
| --- | --- |
| `notifications` | Per-recipient messages. Server-created; clients may read, update and dismiss. |
| `notification_preferences` | Per-user, per-type in-app and email toggles. |
| `files` | Metadata for objects in Supabase Storage. No bytes in the database. |
| `audit_logs` | Append-only security and change trail. |

## **7.7 AI**

| Table | Purpose |
| --- | --- |
| `ai_analysis_runs` | One AI invocation: scope, period, provider, model, input hash, status, output. |
| `ai_usage` | Token and cost accounting. |

`input_hash` exists so a retried generation is idempotent. AI output is stored with a
`output_schema_version` and a `data_limitations` field, because a report that silently omits data it
could not access is worse than one that says so. AI records are readable by authorized users and
writable only by the server. **AI output is never authoritative and never decides a compensation,
promotion or termination outcome.**

---

# **8\. Entity relationships**

The core of the model. Attendance, tasks, performance and leave hang off `employees`, which is why
archival rather than deletion matters.

```mermaid
erDiagram
    auth_users ||--o| user_profiles : "has profile"
    auth_users ||--o{ organization_members : "holds roles"
    organizations ||--o{ organization_members : "scopes roles"
    organizations ||--o{ branches : "contains"
    organizations ||--o{ departments : "contains"
    departments ||--o{ employees : "employs"
    branches ||--o{ employees : "locates"
    employees ||--o{ employees : "reports to"
    employees ||--o{ employee_employment_history : "history"

    employees ||--o{ attendance_records : "has"
    attendance_events }o--|| employees : "punched by"
    attendance_records ||--o{ attendance_corrections : "amended by"

    employees ||--o{ task_assignments : "assigned"
    tasks ||--o{ task_assignments : "assigns"
    tasks ||--o{ task_submissions : "receives"
    task_submissions ||--o{ task_submission_files : "attaches"
    tasks ||--o{ task_comments : "discussed"
    tasks ||--o{ task_dependencies : "depends"
    tasks ||--o{ task_activity : "logs"

    employees ||--o{ goals : "sets"
    kpis ||--o{ employee_kpis : "measured by"
    employees ||--o{ employee_kpis : "measured in"
    employees ||--o{ feedback : "receives"
    employees ||--o{ performance_reviews : "reviewed in"
    performance_reports ||--o| performance_reviews : "finalizes"

    employees ||--o{ leave_requests : "requests"
    leave_types ||--o{ leave_requests : "types"
    employees ||--o{ salary_records : "paid by"
    employees ||--o{ promotions : "promoted"
    employees ||--o{ training_records : "trained"
    employees ||--o{ certifications : "certified"

    auth_users ||--o{ notifications : "receives"
    auth_users ||--o{ audit_logs : "acts as"
    employees ||--o{ ai_analysis_runs : "analysed by"
    performance_reports ||--o{ ai_analysis_runs : "produces"
```

Not shown: the `private` authorization schema, the `auth` schema tables, and indexes. Full column
detail is in `backend/supabase/types/database.types.ts`.

---

# **9\. Authorization**

Authorization is decided by the database. The server re-checks it, and the UI hides what the user
cannot do, but neither is the enforcement point.

## **9.1 The `private` schema**

Ten functions live in a `private` schema that `anon` and `authenticated` have no `USAGE` on, so the
predicates cannot be probed from the client. Every function that reads application tables is
`STABLE SECURITY DEFINER` with `set search_path = ''` and fully qualified references, so it cannot be
hijacked through a `search_path` or a same-named object in another schema.

`EXECUTE` is revoked from `PUBLIC` and granted only to `authenticated` and `service_role`.

| Function | Answers |
| --- | --- |
| `is_platform_admin()` | Is the caller on the cross-tenant allowlist? |
| `is_org_member(organization_id)` | Active membership in this tenant. |
| `is_org_admin(organization_id)` | Holds `ORGANIZATION_ADMIN`. |
| `is_hr_or_org_admin(organization_id)` | Holds `ORGANIZATION_ADMIN` or `HR_ADMIN`. |
| `is_manager(organization_id)` | Holds any role carrying a reporting line. |
| `has_org_role(organization_id, roles[])` | The shared role check the above are built on. |
| `current_employee_id(organization_id)` | The caller's `employees` row in this tenant, or `NULL`. |
| `is_in_reporting_tree(org, manager, employee)` | Is `employee` at or below `manager` in the reporting chain? |
| `can_access_employee(organization_id, employee_id)` | The core employee-scope predicate. |

`can_access_employee` returns true for: a platform admin, anyone visible to tenant HR or an org
admin, the employee themselves, or an employee inside the caller's own reporting tree.

## **9.2 Scope is a tree, not an organization**

A manager's reach is their reporting tree, not their tenant. `is_in_reporting_tree` walks
`employees.manager_employee_id` recursively, capped at depth 32 and guarded by a visited-id array
so a corrupted or cyclic manager chain cannot hang a query. A manager therefore sees their direct
and indirect reports and cannot enumerate the rest of the clinic.

`PLATFORM_SUPER_ADMIN` deliberately does **not** appear in any of these predicates. Holding the
role without a matching `platform_admins` row grants nothing; both are required. The allowlist table
itself is not readable by tenants.

## **9.3 Policy matrix**

80 policies across all 37 tables. Every table has RLS enabled — there is a test asserting that no
public table is left without it.

| Command | Policies | Tables |
| --- | --- | --- |
| `SELECT` | 36 | 36 |
| `INSERT` | 12 | 12 |
| `UPDATE` | 11 | 11 |
| `DELETE` | 6 | 6 |
| `ALL` | 15 | 15 |

The tables that are **readable but not client-writable** are the important ones. They have a
`SELECT` policy and no write path, because the server produces them:

`attendance_events`, `attendance_records`, `attendance_corrections`, `audit_logs`,
`employee_employment_history`, `task_activity`, `notifications`, `ai_analysis_runs`, `ai_usage`.

`attendance_records` and `notifications` are additionally updatable by the client — marking a
notification read, and an HR-approved correction being finalised — but never insertable and never
deletable.

## **9.4 Rules enforced in policies, not in the UI**

- A client-supplied `organization_id` is never honoured on a write. `WITH CHECK` re-derives the
  tenant from the session, so a forged id is rejected by the database.
- A leave request cannot be approved by its requester, including by supplying a forged `reviewed_by`.
- A task submission cannot be approved by the person who submitted it.
- A review cannot be written by the employee it is about.
- An attendance correction cannot be approved by the person who requested it.
- An audit entry cannot be attributed to another user.
- Notification visibility is restricted to the recipient.

---

# **10\. Privileges**

Migration 013 revokes first and then re-grants, because Supabase's stock configuration grants broad
privileges on everything in `public` to both `anon` and `authenticated`. That default is wrong for
this application.

| Role | Result |
| --- | --- |
| `anon` | **No privileges on any application table.** An unauthenticated request cannot read anything. |
| `authenticated` | Only the operations a policy actually permits, granted per table. |
| `service_role` | All tables, because it bypasses RLS. Server-side jobs only. |
| `PUBLIC` | Revoked from the `private` functions. |

Default privileges are revoked too, so a future migration that creates a table does not silently
inherit the over-broad Supabase default. **New tables fail closed**: a new table is unreachable
until someone deliberately grants access to it.

`service_role` must never be used to answer a user request. It bypasses the entire authorization
model, so a single mistake there is a full cross-tenant data leak.

Note that table privileges are only the outer gate. They decide *whether a role may attempt an
operation at all*; RLS decides *which rows it sees*. Both are required, and a grant is never a
substitute for a policy.

---

# **11\. Data integrity**

103 check constraints and 115 foreign keys. The rules that exist because the data would otherwise
become quietly wrong:

- **Termination is tied to status.** `(employment_status = 'TERMINATED') = (termination_date is not
  null)`. An active employee cannot carry a termination date, and a terminated one cannot lack it.
- **Archival requires inactivity.** `deleted_at` cannot be set while the employee is active.
- **No self-management.** An employee's `manager_employee_id` cannot be themselves.
- **Completed work records when it completed.** A completed task carries `completed_at`; a
  non-completed one does not. A submitted task must require approval.
- **One open salary record.** A partial unique index prevents overlapping effective-dated
  compensation, so "current salary" is unambiguous.
- **Self-approval is impossible** for leave, task submissions, performance reviews and attendance
  corrections.
- **Percentages are bounded** and a `PERCENTAGE` KPI must declare `%` as its unit, so progress
  arithmetic is never ambiguous.
- **Absence means zero minutes.** An `ABSENT` or `LEAVE` record must record `worked_minutes = 0`.

Deferrable foreign keys are used where a table must reference a row created later in the same
transaction, and are marked `NOT VALID` where a large existing table would otherwise lock.

---

# **12\. Indexes**

147 indexes across the 37 tables, 72 of them unique. The pattern is deliberate:

- A unique index on every tenant-scoped natural key — for example
  `unique (organization_id, id)` on each tenant table, `(organization_id, employee_number)` on
  `employees`, `(organization_id, user_id)` on `organization_members`.
- A unique constraint on every composite foreign key, so the referenced side is always a valid
  target and lookups stay index-only.
- A partial unique index enforcing "one open salary record per employee".
- Indexes on the columns policies actually filter on: `organization_id` first, then
  `employee_id`, `status` and date ranges.
- Partial indexes for the hot append-only paths, notably `audit_logs` and `task_activity` ordered
  newest-first.

Metrics are computed in SQL, in views or RPC functions, never reimplemented per page. A metric
formula that exists in two places will eventually disagree with itself.

---

# **13\. AI boundary**

The database enforces the parts of the AI boundary that are enforceable:

- AI sees only authorized data. AI runs are reached through the same employee-scope predicate as
  every other employee-scoped read, and an organization-wide run is not exposed to an ordinary
  employee.
- AI cannot start a run. `ai_analysis_runs` is readable by authorized users and writable only by the
  server.
- AI cannot write anything else. There is no client write path to compensation, promotion,
  performance reviews or employee records.
- AI output is versioned and self-describing: `output_schema_version` and `data_limitations` travel
  with every result, so a report that could not see all the data says so rather than implying it did.
- AI cannot execute SQL, and no prompt is assembled in the browser.

---

# **14\. Development seed**

`backend/supabase/seed.sql` loads with `supabase db reset`.

**Everything in it is fictional.** "NRQ Dental Clinic", its branches, staff names, phone numbers,
emails and salary figures are invented. It must never be loaded into a real environment.

UUIDs are fixed literals rather than random so the fixture is reproducible and a specific row can be
referenced from Supabase Studio or a test.

The fixture contains two tenants, which is deliberate: cross-tenant isolation is only testable if
there is more than one tenant. It also includes an employee with no login, an archived employee, a
self-consistent attendance day with a correction, and a completed and a pending task submission.

### **14.1 Demo accounts**

Seven accounts share the password `MusterDemo!2024`.

> This password is an intentional development placeholder, published here on purpose so it is never
> mistaken for a credential. A real environment provisions users through the signup or admin API and
> never runs this file.

| Email | Role | Tenant |
| --- | --- | --- |
| `admin@nrq.example` | `ORGANIZATION_ADMIN` | NRQ Dental Clinic |
| `hr@nrq.example` | `HR_ADMIN` | NRQ Dental Clinic |
| `manager@nrq.example` | `MANAGER` | NRQ Dental Clinic |
| `dentist@nrq.example` | `EMPLOYEE` | NRQ Dental Clinic |
| `hygienist@nrq.example` | `EMPLOYEE` | NRQ Dental Clinic |
| `reception@nrq.example` | `EMPLOYEE` | NRQ Dental Clinic |
| `assistant@nrq.example` | `EMPLOYEE` | NRQ Dental Clinic |

The file creates matching `auth.users` and `auth.identities` rows, because Supabase requires an
identity row for email sign-in.

---

# **15\. Testing**

```bash
supabase test db
```

`backend/supabase/tests/rls_policies.test.sql` is a pgTAP suite covering cross-tenant isolation,
employee scope, the reporting tree, salary and audit visibility, self-approval attempts, append-only
history, server-only write paths, the organization admin quorum, the platform-role boundary, and
unauthenticated access. It uses a two-tenant fixture and re-runs each statement as `authenticated`
and `anon` with a simulated JWT subject, exactly as PostgREST would.

The suite uses `no_plan()` rather than a fixed count, because a stale plan silently stops testing
anything instead of failing loudly.

**The bar is not "the query returned no error."** For reads, RLS filters rows silently, so a denied
read means *zero visible rows*. A test that only checked for an error would pass against a policy
that leaks every row in the tenant. For writes, denial means no grant, an RLS violation, or zero
affected rows.

**Refusals are asserted by SQLSTATE, not by message.** `throws_ok(…, '23514', …)` rather than
matching English text, because the wording of a constraint error has changed between Postgres
versions and the code has not.

**A test that passes for the wrong reason is worse than a failing one.** The platform-role assertion
in this suite was, until the admin-quorum work, passing only because the acting administrator had
accidentally been demoted by an earlier statement — so the refusal came from the insert policy rather
than from anything to do with the role it claimed to test. Tests that share a mutable fixture are
where that kind of thing hides, which is why every sequence that changes a role restores it before
the next assertion.

---

# **16\. Generated types**

`backend/supabase/types/database.types.ts` describes every table, enum and foreign key as
TypeScript. It is generated, never hand-edited, and must be regenerated after any schema change.

**Status of the current file.** The `Update` shapes were brought into line with the migrations'
actual nullability — columns declared without `not null`, and references declared
`on delete set null`, are `T | null`. This was verified column-by-column against the migrations for
the tables that changed. It was *not* produced by `supabase gen types` against a live project,
because no project credentials are available in this environment, so a regeneration is still the
authority and should be run before the next schema change. The failure this guards against is
specific: an `Update` shape that omits `| null` makes a legitimate write a type error, and the
workaround people reach for is `any`.

The file was produced by reading the PostgreSQL catalog directly and rendering it in the shape
`supabase gen types typescript` produces, because that CLI was not available in the environment
where this schema was built. The header records this. Once the CLI is available, regenerate with:

```bash
supabase gen types typescript --local > backend/supabase/types/database.types.ts
```

Types live under `backend/` rather than `client/` because the frontend does not talk to the database
directly; data access belongs to the backend. Introducing a browser-side Supabase client would be a
separate, deliberate decision.

---

# **17\. Known limitations**

- **Storage objects are not modelled here.** `files` holds metadata only. Buckets and their storage
  policies are a separate concern and are not yet defined.
- **No SQL views or RPC functions yet.** Metrics are currently derivable from the base tables; the
  requirement that a metric be computed in exactly one place is not yet backed by a view.
- **Idempotency keys are not yet enforced in the schema.** `ai_analysis_runs.input_hash` anticipates
  this, but Morning Muster and recurring task generation have no table yet.
- **Seed data is English-only and single-currency in practice**, although `organizations` carries
  both `timezone` and `default_currency` and the schema is currency-agnostic.
