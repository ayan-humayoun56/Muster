# Supabase Edge Functions

TypeScript-first server-side functions (Deno runtime) for work that must not run in the browser
and must not depend on a user's browser session being open:

- scheduled workflows (Morning Muster, recurring task generation, missing-checkout detection)
- AI operations behind a provider abstraction
- inbound webhooks
- privileged integrations

## Rules

- Never trust input. Validate every payload at the function boundary.
- Verify webhook signatures and timestamps before processing.
- Keep functions idempotent so retries do not create duplicate reports, notifications or tasks.
- Never log secrets, access tokens, or unnecessary sensitive employee data.
- A function holding the Supabase secret key bypasses Row Level Security. Such functions must
  re-establish the caller's authorization explicitly and must never widen a user's data scope.

Each function lives in its own subdirectory (`functions/<name>/index.ts`) and is deployed with
`supabase functions deploy <name>`.

No functions are implemented yet.
