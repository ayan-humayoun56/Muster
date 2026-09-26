# AGENTS.md

This file is the engineering contract for Muster. It governs every change made in this
repository, including changes made by AI coding agents.

Muster is a **modular monolith**: one repository, one application, one primary database,
with clearly separated domain modules. It is intentionally **not** a set of microservices.

The governing principle:

> **The database is the source of truth. The server enforces business rules. The UI makes
> those rules usable. AI interprets authorized data; it does not become the source of truth.**

---

## 1. Architecture Rules

1. **Read `docs/` before implementing major features.** The PRD, FRD, TRD, system architecture
   and UI/UX documents are the specification. Do not invent requirements.
2. **Do not introduce microservices** unless explicitly required. No Kubernetes, Kafka,
   RabbitMQ, Redis, dedicated AI service, or multiple databases.
3. **Keep the application modular.** Each business domain lives in its own feature module and
   owns its business-specific code.
4. **Keep frontend and backend responsibilities separated.** `client/` is presentation and
   application logic; `backend/` is database, infrastructure and edge functions.
5. **Do not move backend logic into client-side code** merely for convenience.
6. **Critical business rules must never exist only in the UI.** The server and database enforce
   them.
7. **PostgreSQL remains the source of truth** for persistent business data. Client state and
   AI output are never authoritative.
8. **Prefer the simplest architecture that can safely support the requirements.** Do not build
   infrastructure before it is needed.

### Module boundaries

- `features/<domain>/` owns that domain's actions, queries, schemas, services, components, types
  and utils.
- Modules must not import another module's internal implementation. Depend on its public interface.
- Shared UI primitives live in `components/ui/`. Application shell lives in `components/layout/`.
  Shared non-primitive components live in `components/shared/`. Business UI stays in its feature module.
- Do not put business logic into generic UI components.

### Layering

```text
Presentation → Application → Domain → Data Access → Infrastructure → PostgreSQL / Supabase
```

The frontend is the presentation and application layer. Domain rules, data access and
infrastructure are not implemented in the browser.

---

## 2. Security Rules

1. **Never disable Row Level Security.** RLS is a primary security boundary, not a performance option.
2. **Never bypass authorization because the UI hides a feature.** Assume every request is hostile.
3. **Never trust client-provided `organization_id`.** Tenant scope is derived from the
   authenticated user's organization membership.
4. **Never trust client-provided `employee_id`** for authorization. The acting employee is
   resolved from the authenticated session.
5. **Never expose server secrets to the browser.** Only `NEXT_PUBLIC_*` variables reach the client.
   Supabase secret keys, AI keys, `RESEND_API_KEY`, `CRON_SECRET` and `SENTRY_DSN` are server-only.
   The Supabase secret key bypasses RLS and must never be used to serve a user request.
6. **Validate all user-controlled input** at the application boundary, server-side, regardless of
   client-side validation.
7. **Enforce authorization server-side** for every server action, route handler and edge function.
8. **Sensitive actions must eventually be auditable.** Account changes, permission changes,
   employee record changes, attendance corrections and salary changes generate audit events.
9. **Never expose raw database or provider errors to users.** Translate them into understandable
   messages; keep the technical detail in logs.
10. **Never log** passwords, API keys, access tokens, or unnecessary sensitive employee data.
11. **Sensitive data** — salary, employee documents, performance reviews, HR records, AI reports —
    requires stricter authorization than ordinary task data.

### AI safety boundary

- AI receives only **authorized + necessary + relevant** data for the reporting period. Never the
  organization database.
- Prompts are constructed server-side. AI output is validated against a schema before storage.
- AI must never generate or execute SQL, and must never read arbitrary employee records.
- AI must not autonomously terminate, promote, demote, discipline, or change compensation, and must
  not label an employee as dishonest or problematic. Human review is part of the architecture.
- AI failure must not break core workforce management.

---

## 3. Database Rules

1. **All schema changes must use migrations** in `backend/supabase/migrations/`.
2. **Never modify production schema manually** without a migration. Never edit an
   already-applied migration; add a new one.
3. **Tenant-owned data must include appropriate tenant isolation.** Tenant-owned tables carry
   `organization_id`, and RLS is enabled with policies for every exposed operation.
4. **Do not create duplicate sources of truth.**
5. **Prefer soft deletion / archival for important employee records.** Use `deleted_at` or an
   equivalent archived status so historical attendance, task and performance records survive.
6. **Keep user identity separate from employee identity**: `auth.users` → `user_profiles` →
   `employees`. An employee may leave the organization while their history is preserved.
7. **Audit logs are append-only.** Normal users must not be able to update or delete them.
8. **Attendance corrections and task history are append-only.** Never silently overwrite a
   correction or an event; record the original value, the corrected value, the actor, the reason
   and the timestamp.
9. **Sensitive tables** (salary, documents) must be separate from broadly-readable tables so that
   RLS can scope them tightly.
10. **Idempotency is required** for Morning Muster, recurring task generation, email delivery,
    webhooks, AI report generation and attendance event processing. A retry must not create
    duplicate records.
11. **Metrics are computed once, centrally** — in SQL views, RPC functions or server queries.
    Different pages must not implement different formulas for the same metric.

---

## 4. Code Quality Rules

1. **Use TypeScript.** Strict typing is enabled; do not weaken it.
2. **Avoid `any`.** Use generated database types, Zod schemas and explicit types instead. If `any`
   is genuinely unavoidable, the reason must be documented at the point of use.
3. **Prefer strict typing** on all public functions, especially server functions.
4. **Avoid unnecessary dependencies.** Do not add a library unless a concrete requirement needs it.
5. **Reuse existing components and utilities** before creating new ones.
6. **Do not rewrite unrelated parts of the application.** Avoid drive-by refactors.
7. **Keep modules focused.** One clear responsibility per module.
8. **Write tests for meaningful business logic** — attendance calculations, task state transitions,
   permission utilities, validation, AI output parsing, notification rules — and RLS/tenant-isolation
   tests for every exposed table.
9. **Run type checking and linting after meaningful changes.** `pnpm typecheck` and `pnpm lint`
   must pass before work is considered complete.
10. **Classify errors** rather than throwing raw ones: validation, authentication, authorization,
    not found, conflict, rate limited, external service, internal.
11. **Never hardcode organization-specific policy** (work hours, grace periods, thresholds, KPI
    definitions). These are tenant data, not code.
12. **Do not commit secrets, credentials, or generated sensitive employee data.**

### Frontend conventions

- The App Router is the routing system. `client/src/app/` owns routes and layouts.
- Accessibility is a core requirement, not a later task: semantic HTML, visible keyboard focus,
   WCAG 2.2 AA contrast, ~44×44px touch targets, status never conveyed by color alone, and
   `prefers-reduced-motion` respected.
- Every page must define loading, empty, error and success states.
- Consume design tokens; do not introduce arbitrary colors, spacing values, radii or animations.
- Reuse components. Do not invent page-specific visual patterns.
- Do not independently calculate business metrics in React.

---

## 5. AI Coding Rules

1. **Inspect the repository before making changes.** Understand what already exists.
2. **Read the relevant documentation before implementing features.**
3. **Plan before coding.** For any non-trivial change, state the plan first.
4. **Make small, verifiable changes.** One concern at a time.
5. **Never invent undocumented architecture.** If the documentation does not cover a decision,
   ask or report the gap rather than guessing.
6. **Never silently change product requirements.** If the implementation appears to conflict with
   the PRD/FRD, stop and report the conflict.
7. **Report assumptions explicitly.**
8. **Follow this loop:** understand requirement → inspect repository → plan → implement → typecheck
   → lint → test → security review → summarize.
9. **After implementation, always report:**
   - files changed
   - what was implemented
   - tests and checks executed (with actual results)
   - remaining issues, blockers and assumptions
10. **Do not claim a check passed unless it was actually run.**

---

## 6. Repository Rules

- `branding/` is read-only for feature work. Do not modify, regenerate or replace brand assets.
- `docs/` documentation is the specification. Do not rewrite it to match an implementation.
- Commit messages are written in the imperative mood and describe one logical change.
- Branches: `main`, `development`, `feature/*`, `fix/*`.
- Secrets never enter the repository. `.env*` files are ignored; only `.env.example` templates
  are committed, and they contain placeholders only.
