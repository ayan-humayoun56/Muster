# `client/src`

Frontend application source. Business features are intentionally absent at this stage.

```text
src/
├── app/          Next.js App Router: routes, layouts, global styles
├── components/
│   ├── ui/       shadcn/ui primitives (generated, do not hand-edit)
│   ├── layout/   application shell (top bar, sidebar)
│   └── shared/   shared non-primitive components
├── features/     business domain modules (see features/README.md)
├── config/       static product configuration
├── hooks/        reusable React hooks
├── lib/          framework-agnostic utilities and server-only modules
└── types/        cross-cutting TypeScript types
```

Global styles live in `app/globals.css` because that is where the Next.js App Router and the
shadcn/ui configuration expect them.
