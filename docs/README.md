# Muster documentation

The documents in this directory are the specification for Muster. They are the source of truth
for requirements and architecture. When the implementation and a document disagree, the
document wins — fix the implementation, or report the conflict rather than silently redesigning.

## Product

| Document | Purpose |
| --- | --- |
| [Product Requirements Document (PRD).md](./Product%20Requirements%20Document%20(PRD).md) | What the product does, for whom, and what it deliberately does not do. Personas, epics, acceptance criteria, priorities. |
| [Functional Requirements Document (FRD).md](./Functional%20Requirements%20Document%20(FRD).md) | Functional behaviour, module by module, with business rules (`BR-001`–`BR-008`). |
| [AI-Powered Workforce Management & Performance Intelligence Platform.md](./AI-Powered%20Workforce%20Management%20&%20Performance%20Intelligence%20Platform.md) | Original product concept and full feature specification. |

## Technical

| Document | Purpose |
| --- | --- |
| [Technical Requirements Document (TRD).md](./Technical%20Requirements%20Document%20(TRD).md) | Technology stack, data model, API approach, testing, security, deployment, phasing. |
| [System Architecture Document.md](./System%20Architecture%20Document.md) | Layers, modules, data architecture, AI boundary, request flows, repository structure. |
| [auth.md](./auth.md) | Implemented authentication: route surfaces, request path, sign-in, account activation, redirects, session states, organization selection, password policy. |
| [permissions.md](./permissions.md) | Implemented roles and the permission matrix, the application/RLS distinction, per-module data scope, route guards, the role-change boundary. |
| [employees.md](./employees.md) | Implemented workforce records and access: the four records, derived account state, provisioning, account removal, audit vocabulary. |
| [Database Reference.md](./Database%20Reference.md) | Implemented schema, tenancy, authorization, indexes, seed, tests, types. |

## Design

| Document | Purpose |
| --- | --- |
| [UI_UX Requirements Document.md](./UI_UX%20Requirements%20Document.md) | Design personality, colour, typography, spacing, motion, accessibility, component and page requirements. |
| [asana-DESIGN.md](./asana-DESIGN.md) | Reference design analysis underpinning the visual direction. Not a Muster asset. |

## Conventions

- New technical documents should be added to the relevant group above.
- Significant architectural decisions belong in `decisions/` as ADRs.
- Development process documentation belongs in `development/`; security policy in `security/`.
