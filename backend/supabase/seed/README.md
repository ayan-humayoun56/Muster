# Seed data

Development-only seed data, applied by `supabase db reset` via `seed.sql`.

## Rules

- Seed data is for local development and demos only. It must never contain real employee data.
- Credentials used by seed data must be development-only and documented as such.
- Seed data must satisfy the same Row Level Security policies as production data, so that
  RLS behaviour is exercised during development.

No seed data is implemented yet. The seed set is defined in a later step.
