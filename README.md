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

The business schema is not implemented yet.

### Environment

Copy the templates and fill in values locally. Real credentials are never committed.

```bash
cp client/.env.example client/.env.local
cp backend/.env.example backend/.env
```

### Tests

No test runner is configured yet. Testing infrastructure will be added with the first feature
that needs it, and the commands will be documented here at that point.

## Current state

**Implemented**

- Project foundation: pnpm workspace, strict TypeScript, Tailwind theme and design tokens,
  shadcn/ui primitives, Supabase project layout, environment templates, and linting.
- Public marketing landing page (`client/src/features/landing/`): responsive across mobile,
  tablet and desktop viewports, with accessible navigation, reduced-motion support, and
  SEO metadata, `robots.txt` and `sitemap.xml`.

**Not yet implemented**

Authentication, the database business schema and migrations, employees, attendance, tasks,
dashboards, notifications, performance reviews, AI reporting, and email delivery. The
`backend/supabase/` directories contain scaffolding only — no migrations have been written.

No test runner is configured yet.

See [AGENTS.md](./AGENTS.md) for the engineering contract that governs all work in this
repository, and [docs/](./docs/README.md) for the product and technical specifications.
