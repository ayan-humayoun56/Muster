# Database and RLS tests

PostgreSQL tests executed with `supabase test db`, covering:

- tenant isolation (Organization A cannot read or write Organization B's data)
- Row Level Security policies for every exposed table, for each operation
- role-based access (employee, manager, HR/admin)
- append-only guarantees for audit records

These tests are as important as UI tests: a missing RLS policy is a data breach.

No tests are implemented yet.
