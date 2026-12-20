# Muster

**Workforce Management & Performance Intelligence SaaS**

> Call the roll. Run the day.

Muster is a multi-tenant workforce operations platform. It centralizes employee records,
attendance, tasks, notifications, performance and organizational operations, and turns that
operational data into evidence-based insight for managers.

The platform is a decision-support system. It surfaces attendance, task, goal and feedback
evidence for human review — it does not autonomously make employment decisions.

## Repository structure

```text
muster/
├── branding/     product branding assets (logo files) — source of truth
├── client/       frontend application (Next.js)
├── backend/      backend, database and infrastructure (Supabase)
└── docs/         product, technical, design, security and decision documentation
```

The boundary between `client/` and `backend/` is architectural, not organizational
convenience. Frontend and backend responsibilities must not be mixed.

| Directory   | Contents                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------ |
| `branding/` | Brand assets. Never modified by feature work.                                               |
| `client/`   | Next.js App Router application. UI, server components, server actions, route handlers.      |
| `backend/`  | Supabase project: migrations, edge functions, seed data, config, and infrastructure.       |
| `docs/`     | PRD, FRD, TRD, system architecture, UI/UX requirements, security, testing, ADRs.            |

## Technology

Currently established in this repository:

| Layer                | Technology                                                    |
| -------------------- | ------------------------------------------------------------- |
| Framework            | Next.js 16 (App Router)                                        |
| UI library           | React 19                                                       |
| Language             | TypeScript 5 (`strict: true`)                                  |
| Styling              | Tailwind CSS 4                                                  |
| Components           | shadcn/ui on Radix UI primitives                               |
| Icons                | Lucide                                                          |
| Backend platform     | Supabase                                                       |
| Database             | PostgreSQL with Row Level Security                             |
| Authentication       | Supabase Auth (planned)                                        |
| File storage         | Supabase Storage (planned)                                     |
| Realtime             | Supabase Realtime (planned)                                    |
| Server functions     | Next.js server actions / route handlers + Supabase Edge Functions |
| Package manager      | pnpm (workspace root)                                          |
| Source of truth      | PostgreSQL                                                     |

Planned but not yet installed, and to be added only where a feature requires them:
Zod, React Hook Form, TanStack Table, Recharts, Vitest, React Testing Library, Playwright,
Resend, Sentry, and an AI provider abstraction over OpenAI / Anthropic / Google.

## Development

### Prerequisites

- Node.js (current LTS)
- pnpm
- Supabase CLI (only required for local database work)

### Install

```bash
pnpm install
```

### Run the frontend

```bash
pnpm dev
```

http://localhost:3000

The frontend also runs independently from its own directory:

```bash
pnpm --dir client dev
```

### Type checking

```bash
pnpm typecheck
```

### Linting

```bash
pnpm lint
```

### Production build

```bash
pnpm build
pnpm start
```

### Database

Local Supabase stack (requires Docker and the Supabase CLI):

```bash
supabase start            # from backend/
supabase db reset         # apply migrations + seed data
supabase migration new <name>
```

### Environment

Copy the templates and fill in values locally. Real credentials are never committed.

```bash
cp client/.env.example client/.env.local
cp backend/.env.example backend/.env
```

`SUPABASE_SECRET_KEY` is required for organization creation (`/organization/create`) and is
server-only. It must never be prefixed with `NEXT_PUBLIC_`. Without it that route returns a
configuration error rather than attempting to provision anything.

### Tests

```bash
cd client && pnpm test        # Vitest, including the database-pg harness
cd client && pnpm typecheck
cd client && pnpm lint

cd backend && supabase test db    # RLS and permission suite (needs the local stack)
```

## Current state

**Implemented**

- Project foundation: pnpm workspace, strict TypeScript, Tailwind theme and design tokens,
  shadcn/ui primitives, Supabase project layout, environment templates, and linting.
- Public marketing landing page (`client/src/features/landing/`): responsive across mobile,
  tablet and desktop viewports, with accessible navigation, reduced-motion support, and
  SEO metadata, `robots.txt` and `sitemap.xml`.
- Database schema and migrations (`backend/supabase/migrations/`): organizations, branches,
  departments, employees, organization members, audit log, RLS policies, and helper functions.
- Authentication (`client/src/features/auth/`): sign in, account activation, password recovery,
  organization switching, and the signed-in-but-no-workspace states.
- Self-service organization creation (`client/src/features/onboarding/`, Prompt 06.6): a public
  two-step form, a single restricted `provision_organization_with_owner` RPC, compensation on
  failure, and a real-data setup checklist on the dashboard.
- A permission matrix (`client/src/features/authorization/`) enforced in application code and
  mirrored by RLS.

**Not yet implemented**

Employee invitation, attendance, tasks, dashboards beyond the shell, notifications, performance
reviews, AI reporting, and email delivery.

**Deliberately not implemented**

Public sign-up in the Supabase Auth API. `/organization/create` provisions the first identity
server-side and sign-up stays disabled (`enable_signup = false`), so the publishable key cannot be
used to create an account for an arbitrary email address. See [docs/auth.md](./docs/auth.md) §2b.

See [AGENTS.md](./AGENTS.md) for the engineering contract that governs all work in this
repository, and [docs/](./docs/README.md) for the product and technical specifications.
