# Authentication

How a person becomes an authenticated Muster user, what they may then reach, and the rules that
make both hold. This document describes the **implemented** system. Where behaviour is deliberate
rather than incidental, the reason is given, because the obvious alternative is usually the wrong
one here.

- Roles and the permission matrix: [permissions.md](./permissions.md)
- Schema, policies and constraints: [Database Reference.md](./Database%20Reference.md)

---

## 1. Shape of the system

Muster has **no self-service registration**. Accounts are created by an organization's
administrator, and the person signing in already holds a membership row. This is a product
decision, not an omission, and it removes an entire class of problem: there is no unowned account,
no invite-to-nowhere, and no path by which someone authenticates successfully and then discovers
they belong to nothing.

Consequences that run through everything below:

- There is no `/signup` route, and the auth API has sign-up disabled
  (`enable_signup = false` in `backend/supabase/config.toml`). The missing screen is the real
  control; the disabled flag makes the screen unnecessary to bypass.
- A user with a valid session but no membership is a **legitimate state**, not an error. It has its
  own screen (§6) rather than an exception.
- `redirectTo` after sign-in can only ever be an in-app path. There is no onboarding to enter.

## 2. Route surfaces

| Route | Purpose | Session required |
| --- | --- | --- |
| `/login` | Email and password. | No — an authenticated visitor is redirected to `/dashboard`. |
| `/forgot-password` | Requests a recovery link. Reports success whether or not the address exists. | No |
| `/reset-password` | Sets a new password. | Recovery session only |
| `/account` | The signed-in-but-no-workspace states. | Yes |
| `/access-denied` | Session valid, role may not open the route. | Yes. Answered by the proxy first, then by the protected layout. |
| `/(protected)/**` | The application. | Yes, plus a `ready` context. |

Routes are declared once in `client/src/config/routes.ts`. Nothing hardcodes a path, and a test
(`client/src/config/navigation.test.ts`) fails if navigation and the route table disagree.

## 3. The request path

```text
request
  │
  ├─ proxy (src/proxy.ts) .................. refreshes the cookie session, then
  │    ├─ session required + none ........... 307 → /login?redirectTo=<path>
  │    ├─ auth route + already signed in .... 307 → /dashboard
  │    └─ otherwise .......................... pass through
  │
  ├─ (protected)/layout.tsx ................. resolves context, and for any
  │    └─ status ≠ ready ................... state that is not `ready`, redirects
  │                                          to /account — never to a sibling
  │                                          route, which would loop
  │
  └─ page → requireAppContext() → requirePermission(...)
```

### Why the proxy is deliberately thin

`client/src/proxy.ts` refreshes the session and answers one question: *is there a session?* It does
**not** resolve organizations, roles or permissions.

Those require RLS-scoped database reads, so they live in the server tree where they run against the
same policies that protect the data. A proxy that resolved roles would need elevated access to do
it, and elevated access in a request-path component is exactly the thing this architecture avoids.

Refreshing there is still worth it: it is the only place guaranteed to run before any protected
render, so rotating tokens once per navigation keeps the rest of the tree reading a current
session.

## 4. Signing in

`loginAction` (`client/src/features/auth/actions/login.ts`) validates with Zod, authenticates
through the user's own Supabase session, and redirects — all on the server.

Submitting through a Server Action rather than signing in from the browser matters for one reason:
**the cookies and the redirect arrive in the same response.** A client-side sign-in has to
authenticate, then navigate, and the refresh token is at risk in the gap. Nothing sensitive is
handled in browser JavaScript.

Steps, and what each one is for:

1. **Validate.** Email ≤ 254 chars, password non-empty, `redirectTo` bounded to 512.
2. **`signInWithPassword`.**
3. **On failure, classify and log without the address.** The log gets the error *kind* and a masked
   email. A log is a place a password reset should not become an employee directory, and an
   unmasked address in one is a small data leak that is very hard to notice later.
4. **Clear the organization preference cookie.** Scoped to the account that just signed in. Carrying
   it across would let the next person at a shared machine land in a tenant they do not belong to —
   and RLS would then refuse every query, which reads as a broken product rather than a denied one.
5. **Redirect to a sanitized target.**

### Error messages

Failures are classified into a fixed set of kinds (`client/src/features/auth/lib/errors.ts`) and
mapped to a message. Two rules are load-bearing:

- **No provider error ever reaches the user.** Technical detail stays in the log.
- **Credential failure is not attributed to a field**, and the message does not distinguish a wrong
  password from an unknown address. Saying "this password is wrong" confirms the account exists,
  which turns the sign-in form into a membership oracle for anyone with a list of addresses.

The same reasoning governs `/forgot-password`: `resetPasswordForEmail` behaves differently for a
known and an unknown address, and the form reports identical success either way. **Rate limiting is
the one exception** — it is surfaced, because it is the only case where the honest response is "wait"
rather than "check your inbox".

## 5. Redirects

`redirectTo` arrives from a query string, so it arrives from whoever crafted the link. Forwarded
unchecked it is an **open redirect**: an attacker sends a genuine Muster link that lands the victim
on a page built to harvest the session that was just created.

`sanitizeRedirectTarget` (`client/src/config/redirect.ts`) accepts only a same-origin absolute path
that this application actually has. It rejects:

| Input | Why |
| --- | --- |
| `//evil.example` | Passes a naive `startsWith("/")` check; browsers resolve it as an absolute URL. |
| `/\evil.example` | Browsers normalise `\` to `/`. Rejected outright rather than normalised. |
| `https://evil.example` | Off-origin. |
| `/login` | Would loop: the proxy ejects an authenticated visitor, the action sends them back. |
| `/reset-password` | Same, for a recovery session. |
| Any unknown path | Would 404 immediately after a successful sign-in, reading as failure. |

Everything else falls back to `/dashboard`.

The function lives in `config/` rather than in a feature because **two** features need it — sign-in
and the organization switcher. The `auth` feature already imports from `session`, so exporting it
from `auth` and importing it into `session` would have closed a cycle.

### The organization switcher is the second caller

`switchOrganizationAction` also takes a `redirectTo`, and it previously used its own
`startsWith("/")` check. That accepted `//evil.example`, so an attacker could send someone through
a **real, working organization switch** and out to a page of their choosing — a phishing link with
the user's own successful action immediately preceding it. It now uses the same sanitiser.

## 6. Session states

`getAppContext` (`client/src/features/session/lib/context.ts`) resolves one discriminated union.
Modelling it as a union rather than an object of nullable fields means a component cannot read
`organization.name` without first proving a membership exists — TypeScript rejects the access rather
than letting it render `undefined`.

| Status | Meaning | Screen |
| --- | --- | --- |
| `unauthenticated` | No valid session. | Redirect to `/login` |
| `pending_membership` | Authenticated, no active membership. `pendingReason` distinguishes never-added, invited, suspended and removed. | `/account` |
| `organization_suspended` | Membership active, organization not `ACTIVE`. | `/account` |
| `employment_inactive` | Membership active, own employment `SUSPENDED`/`INACTIVE`/`TERMINATED`. | `/account` |
| `no_employee` | Active member of an active organization, but no employee record. | `/account` |
| `ready` | The normal case. | The application |

### Why `employment_inactive` is not `organization_suspended`

These are indistinguishable to a route guard and **opposite in meaning**. A terminated employee is
told their own employment has ended; the organization is still operating. Reporting it as a
suspended tenant is a false claim about their employer, and it points them at an administrator to
fix a problem that does not exist.

The record is retained rather than deleted — attendance, tasks and performance history must stay
reportable after someone leaves — so only access is withdrawn.

### Why `no_employee` is not a dead end

A membership grants access in this system, not an employee row. An owner who is not on the payroll,
or an HR record created before the person ever signed in, is a legitimate and fully functional
administrator. Blocking the application would make it impossible to create the missing record from
the very screen meant to create it.

## 7. Organization selection

The active organization is a **preference**, held in the HTTP-only `muster-organization` cookie. It
is not a source of authority, and it cannot widen access:

- The candidate id is re-verified against the memberships the *current session* is entitled to
  (`getAppContext`). Without that check, a user could write any organization id into the cookie and
  be handed a context they have no part in — the shell would confidently display a tenant they
  cannot access, and the refusal would come from the database as an unexplained failure.
- The read is an ordinary query through the user's own session. **No admin client, no RLS bypass.**
- With no preference, a user with exactly one membership gets it; with several, they are asked.

The cookie name lives in `client/src/features/session/lib/cookie-name.ts` because it is needed by
client components, and importing the module that reads cookies would drag `server-only` into the
browser graph.

## 8. Passwords

Enforced in **two** places that have to agree, because the client cannot see the server's settings
and the server knows nothing about which form submitted the request:

| Rule | Client (`features/auth/lib/schemas.ts`) | GoTrue (`config.toml`) |
| --- | --- | --- |
| Minimum length | 8 | `minimum_password_length = 8` |
| Character classes | lower + upper + digit | `lower_upper_letters_digits` |
| Maximum length | 72 | — |

Symbols are deliberately not required: the client does not ask for them, and a rule the interface
never states produces rejections users cannot act on.

`client/src/features/auth/auth-config.test.ts` reads the config and fails if the two drift. The
drift is silent and one-directional — while GoTrue is *weaker*, a developer testing through the UI
sees the client rule and concludes the server agrees.

Reset is a three-step exchange, and the first step is the one that matters:

1. `/reset-password` checks for a recovery session **before rendering the form**, so someone whose
   link has expired is told immediately rather than after choosing a new password.
2. `resetPasswordAction` re-checks the session server-side with `getUser()`. A client-side check
   would be a hint, not a control.
3. `updateUser({ password })` applies the change.

The recovery link returns to the browser that requested it, so the flow is same-device. Revoking
other sessions after a reset is GoTrue's behaviour and is not asserted here — it has not been
verified against a running instance.

## 9. Security properties

| Property | Mechanism |
| --- | --- |
| Tenant isolation | RLS on every tenant-owned table. Never disabled. |
| Authorization | Server-side on every action, route and edge function. UI checks are affordances only. |
| Client-supplied scope | `organization_id` and `employee_id` are never trusted; both are resolved from the session. |
| Secrets | Only `NEXT_PUBLIC_*` reaches the browser. The secret key bypasses RLS and is never used to serve a user request. |
| Auditability | Account, permission, employee, attendance-correction and salary changes generate audit events. Append-only. |
| Open redirects | `sanitizeRedirectTarget`, with the shapes tabulated in §5. |
| Account enumeration | Uniform responses on sign-in and recovery. |
| Tokens | Rotated on refresh; HTTP-only cookies; recovery tokens hashed and single-use. |
| Errors | Classified and translated. Raw provider and database errors never reach a user. |

## 10. Testing

```bash
cd client && pnpm test
```

Covers the permission matrix and its fail-closed behaviour, redirect sanitization (including the
switcher's cases), auth schemas, error classification, navigation/route agreement, the
client↔GoTrue password policy, session types, and landing-page links.

Database-side, `backend/supabase/tests/rls_policies.test.sql` runs 46 assertions against the real
policies. See [Database Reference.md](./Database%20Reference.md).

**Not covered by automated tests, and verified by hand:** token rotation, recovery email
delivery, the out-of-band OAuth flow, and concurrent session refresh. These need a running Supabase
instance; PGlite does not reproduce GoTrue.

## 11. Known limitations

- **The password policy is duplicated** between the client schema and `config.toml`, held together
  by a test rather than a shared source. A single source of truth would be better; the two systems
  cannot read each other's configuration.
- **No session management UI.** A user cannot see or revoke their own active sessions.
- **No multi-factor authentication.** GoTrue TOTP is available and unused.
- **Recovery requires the same device.** The link returns to the browser that requested it. The
  alternative — a code entry screen — is a separate flow, not a config change.
