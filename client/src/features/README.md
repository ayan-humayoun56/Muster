# Feature modules

Each business domain (auth, organizations, employees, attendance, tasks, notifications,
performance, leave, goals, ai, reports, audit) will live in its own module directory here.

## Module shape

A module owns all of its business-specific code:

```text
features/<domain>/
├── actions/     server actions / workflows
├── components/  domain UI
├── queries/     server-side data access
├── schemas/     Zod schemas
├── services/    business rules
├── types/       domain types
└── utils/       domain helpers
```

Not every module needs every folder. Do not create empty folders or empty abstractions
to satisfy this structure — add a folder when the module has real code for it.

## Rules

- Modules must not import another module's internal implementation. Depend on a module's
  public interface instead.
- Business rules belong in the module's `services/`, not in React components.
- Shared UI belongs in `components/`; business UI belongs in the module's `components/`.

No feature modules are implemented yet. The first modules will be added with their features.
