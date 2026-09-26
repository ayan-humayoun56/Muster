# Database migrations

Every schema change in Muster must be applied through a migration in this directory.

## Rules

- One logical change per migration file.
- Never modify a migration that has already been applied to a shared or production database; add a new migration instead.
- Never edit a production schema manually as a shortcut.
- Naming convention: `<sequence>_<snake_case_description>.sql`, e.g. `20260101000000_create_organizations.sql`.
- Tenant-owned tables must include `organization_id` and have Row Level Security enabled with policies for every operation that is exposed.

The business schema is not implemented yet. It will be added in a dedicated implementation step.
