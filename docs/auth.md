# Authentication

How a person becomes an authenticated Muster user, what they may then reach, and the rules that
make both hold. This document describes the **implemented** system. Where behaviour is deliberate
rather than incidental, the reason is given, because the obvious alternative is usually the wrong
one here.

- Roles and the permission matrix: [permissions.md](./permissions.md)
- Schema, policies and constraints: [Database Reference.md](./Database%20Reference.md)

---

## 1. Shape of the system

Muster has **one** authentication system. Supabase Auth issues every session, `organization_members`
carries every authorization, and there is no second identity store, no separate sign-in for
platform administrators, and no account table of the application's own.

There are exactly two ways in, and they are not two login systems — they are the same login reached
from two different starting points:

- **A new customer creates an organization** at `/organization/create` and becomes its
  `ORGANIZATION_ADMIN` (§2b). Nobody has to create an account for them first.
- **An invited or existing member signs in** at `/login` and activates their own account through an
  emailed link (§2a).

A user with a valid session but no membership remains a **legitimate state**, not an error, and has
its own screen (§6). Creating an organization does not create an employee record, so the very first
administrator lands in exactly that state by design (§1 of [employees.md](./employees.md)).

`redirectTo` after sign-in can only ever be an in-app path: it is passed through
`sanitizeRedirectTarget`, which rejects absolute and protocol-relative URLs, so an attacker-supplied
`?redirectTo=https://elsewhere.example` cannot turn the sign-in screen into an open redirect.

## 2. Route surfaces

| Route | Purpose | Session required |
| --- | --- | --- |
| `/login` | Email and password. One screen, no role selector. Also offers organization creation as a secondary action. | No — an authenticated visitor is redirected to `/dashboard`. |
| `/organization/create` | Two-step self-service organization creation. The creator becomes the first administrator. | No. Deliberately public: it is the front door for a customer with no account. A signed-in visitor is shown a notice rather than the form. |
| `/activate-account/link` | Exchanges an emailed token for a session, then redirects to the screen beside it. | No — this **is** how the session is created. |
| `/activate-account` | Sets the first password. | Yes — an activation session only |
| `/forgot-password` | Requests a recovery link. Reports success whether or not the address exists. | No |
| `/reset-password` | Sets a new password. | Recovery session only |
| `/account` | The signed-in-but-no-workspace states. | Yes |
| `/access-denied` | Session valid, role may not open the route. | Yes. Answered by the proxy first, then by the protected layout. |
| `/(protected)/**` | The application. | Yes, plus a context that is `ready` **or** `no_employee`. |

Routes are declared once in `client/src/config/routes.ts`. Nothing hardcodes a path, and a test
(`client/src/config/navigation.test.ts`) fails if navigation and the route table disagree.

## 2a. Account activation

An account is created by an organization's provisioning path, never by the person receiving it, and
the first thing they do is choose a password. The link is handled in two steps because of **where
the credential can be read**.

The default Supabase confirmation URL carries its credential in a URL *fragment*
(`#access_token=…`). A fragment is never sent to the server, so handling it requires shipping the
token to the browser and exchanging it there. `backend/supabase/templates/invite.html` therefore
builds the link from `{{ .TokenHash }}` and `{{ .Type }}` instead, so `/activate-account/link` can
call `verifyOtp` server-side and write the session straight into an httpOnly cookie. The token never
reaches client JavaScript, and it is not recoverable from browser history or a `Referer` header.

```text
email link ──▶ /activate-account/link  ── verifyOtp ──▶ cookie ──▶ /activate-account
                    (Route Handler,        (server)                (sets password)
                     one-time)
```

Three deliberate choices:

- **The token type is an allowlist** (`invite`, `recovery`). `verifyOtp` dispatches on that string,
  so an unvalidated value would let a caller choose which token class is presented — `magiclink` or
  `email_change` as readily as `invite`, each carrying different assumptions about whose identity the
  session belongs to. An unrecognised value is rejected before it reaches the auth server.
- **The handler is a Route Handler, not a page.** It has to write cookies, which Server Component
  rendering cannot do.
- **`/activate-account` reuses the password reset schema and form**, so the first password is held to
  exactly the same rules as every subsequent one. Two schemas would eventually disagree.

`INVITED` → `ACTIVE` is **not** performed by this flow, and it is worth being precise about why,
because the opposite is the plausible assumption. GoTrue creates a session in `auth.users` and
nothing more: there is no trigger on `auth.users` in this repository, and the auth server has no
knowledge of an organization's membership table. The transition belongs to the provisioning path —
see `docs/employees.md` §4.

The consequence is that a person who completes activation with an `INVITED` membership is
authenticated but not yet a working member, and the protected layout sends them to `/account`,
which says their access has been granted and is not active yet. That is the honest state rather
than a broken flow, and `activateAccountAction` documents it rather than pretending otherwise.

`client/src/features/auth/lib/activation.ts` is pure and unit-tested, so the token handling can be
tested without a running auth server.

## 2b. Creating an organization

`/organization/create` is the only public write path in the application. It creates a tenant, its
first administrator, and the audit evidence for both.

### Why it needs a privileged database call

It cannot be done under the existing Row Level Security policies, and that is the policies working
rather than a hole in them:

- `organizations` has **no INSERT policy**. At the moment an organization exists, nobody is a member
  of it, so no predicate of the form "the caller is a member of this organization" can be true. The
  only way to write that policy would be to test a membership row that does not exist yet.
- `organization_members` refuses a self-insert explicitly:
  `with check (private.is_org_admin(organization_id) and user_id <> auth.uid())`. `is_org_admin` is
  false for a non-member, and the second clause refuses the self-insert even once it is not. That
  clause is what stops any signed-in user promoting themselves, and onboarding does not relax it.
- `user_profiles` has no INSERT policy either.

So onboarding is the one legitimate operation that happens *before* the caller holds any of the
authority those policies test for. It is performed once, as the server, by
`public.provision_organization_with_owner` (migration 016).

### The security boundary is the grant, not the location

The function is `SECURITY DEFINER` with `set search_path = ''`, so it runs as its owner and RLS does
not apply to the inserts inside it. That is the intent, and it is why the grant block is the part
worth auditing:

- `EXECUTE` is revoked from `PUBLIC` — which every function gets by default — and from `anon` and
  `authenticated`, and granted only to `service_role`.
- `anon` is the role that matters most. The secret key is what the server uses; the **publishable**
  key is public and ships to every browser. With `EXECUTE` revoked from `anon`, the function is
  unreachable from the browser at all.

It lives in `public` rather than `private` because `private` is not exposed through PostgREST, so a
function there could not be called even with the secret key. The schema is the transport, not the
protection.

`backend/supabase/tests/rls_policies.test.sql` asserts the privileges from the catalogue rather than
only asserting the behaviour, because a behaviour test would also pass against a function that does
not exist.

### The write order, and what a partial failure would have cost

One function, one transaction — not four writes from the Server Action. Every intermediate state of
four separate writes is worse than a clean failure:

| State after a partial write | Consequence |
| --- | --- |
| organization written, profile failed | A tenant whose owner can never sign in to it. No owner, so nobody can administer it, and no interface exists to repair it. |
| organization + profile written, membership failed | The same dead tenant, plus a profile for a user with no access. |
| membership written, audit failed | A tenant that exists with no evidence of who created it. For the table whose entire purpose is accountability, the worst of the four. |

Inside one function those states do not exist. The only residue a caller must clean up is the auth
identity created outside the database, which is an inert record with no access to anything.

The Server Action's compensation is therefore narrow and explicit: if the RPC fails, the auth
identity it created is deleted before the error is returned. If the *sign-in* that follows fails, the
organization is **kept** — the tenant is valid and paid for, and deleting it would destroy a real
signup to punish a cookie problem.

### Owner is `ACTIVE`, and is not an employee

The owner membership is created `ACTIVE`, not `INVITED`. An `INVITED` owner would fail the predicates
`resolveAppContext` relies on no better than a guest, would land on the account screen, and would be
told to wait for an administrator who does not exist yet.

No `employees` row is written, and no `platform_admins` row. The first is the product promise that
"an organization and a person are different things"; the second is because creating a tenant is not a
reason to grant cross-tenant visibility.

Two audit rows are written, not one: `ORGANIZATION_CREATED` for the tenant's existence and
`FIRST_ADMIN_ASSIGNED` for the authority that accompanies it, because collapsing them would make
"who had admin here first" unanswerable afterwards. `metadata` carries the public slug and no
personal data.

### Validation, in three layers

The Zod schema, then the function, then the database constraints. Three is not paranoia: this is a
public, unauthenticated, abuse-prone endpoint, and the layer that matters is always the one the
caller can choose to skip.

The function's own checks are not redundant with Zod. A check that exists only in application code
can be bypassed by a future caller using a different validator, and here the cost of a bad row is
permanent.

### The form asks for three fields, not eight

`organizations` has `name`, `slug`, `timezone`, plus `status` and `default_currency` defaults.
`status` and `default_currency` are left alone: a new tenant is `ACTIVE` and USD by default, neither
is a fact the signer asserted, and a form asking them to confirm it would be asking about decisions
the product has not given them a way to change.

**Country is not collected.** There is no `organizations.country` column. `branches.country` exists,
but that is a property of a *location*, not of the organization, and reading a branch column to
populate an organization field would be a category error. Adding the column was rejected: a form is
not a reason to change the schema.

**The timezone is never inferred from the browser.** Attendance boundaries are interpreted in the
tenant's local time, and a zone guessed from a locale string is a wrong answer that quietly shifts
every check-in boundary for the organization. The form offers the list and asks.

### Abuse protection, and its honest limits

Three defences, none of them a substitute for a rate limit at the edge:

1. **Rate limiting** — 5 attempts per hour per address, in-process. Per-instance, reset on deploy,
   lost on restart. The identifier is `x-forwarded-for`, which a caller can forge, so a forged header
   buys a fresh budget. That is stated rather than hidden: the request carries no authenticated
   identity yet, so the network address is all there is. What it does buy is a ceiling on a single
   non-forging caller — the double-click, the stuck retry loop, the naive script.
2. **A honeypot field** that must arrive empty. Cheapest signal available without a third-party
   service. The rejection message is deliberately uninformative, so it teaches nothing.
3. **Supabase Auth's own limits**, which hold regardless of how many application instances exist.

The replacement condition — when this must become a shared store — is recorded in
`client/src/features/onboarding/lib/rate-limit.ts`.

### Disclosure on a duplicate email

A slug collision is reported precisely ("that organization URL is already in use"), because a slug is
a public URL: anyone can discover whether one is taken by requesting it, so the message discloses
nothing new.

An email that is already registered is reported **neutrally**. A precise message here would turn the
form into an account-existence oracle, which is a real disclosure on any system where an address
might belong to somebody who never used Muster.

### Verification, and what is not built

Authentication is currently **immediate**: the Server Action creates the auth identity with
`email_confirm: true` and then signs in with the submitted password. There is no verification email,
no `/verify-email` route, and no resend flow, and no email template is configured in
`backend/supabase/config.toml`.

This is a deliberate, documented simplification rather than an oversight, and it is the main gap in
this section. It is viable because the person supplies their own password and is immediately signed
in with it, so control of the address is proven by the credential rather than by an email round trip.
Switching to a verification step means: `email_confirm: false`, a confirmation template and redirect
in `config.toml`, a `/verify-email` route for the emailed link, a resend action with its own rate
limit (`ONBOARDING_LIMITS.resendVerification` already exists for it), and accepting `signup` as a
third token type in `client/src/features/auth/lib/activation.ts`.

Public sign-up in the Auth API remains disabled (`enable_signup = false` in
`backend/supabase/config.toml`). Onboarding provisions the identity server-side; it does not depend on
that flag, and the flag remains the control that stops anyone else from reaching `auth.signUp` on the
publishable key.

---

## 3. The request path

```text
request
  │
  ├─ proxy (src/proxy.ts) .................. refreshes the cookie session, then
  │    ├─ session required + none ........... 307 → /login?redirectTo=<path>
  │    ├─ auth route + already signed in .... 307 → /dashboard
  │    └─ otherwise .......................... pass through
  │
  ├─ (protected)/layout.tsx ................. resolves context, and for a state
  │    └─ status ∉ {ready, no_employee} .... that cannot use the application,
  │                                          redirects to /account — never to a
  │                                          sibling route, which would loop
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
| `no_employee` | Active member of an active organization, but no employee record. | **The application** |
| `ready` | The normal case. | The application |

`no_employee` is deliberately the one state that is *not* redirected, and the reason is specific
rather than general. An organization cannot be administered from the inside without a person who is
in it: the first Organization Administrator is created during provisioning and often has no employee
record, because the payroll and the administrator are different things. Sending that person to
`/account` — the only screen offering a link to the employee roster — means the first action an
organization can take requires an employee record that only an administrator could have created. The
dependency is circular, and the loop was the bug this state previously caused.

So `no_employee` is a first-class **workspace** context. What it is *not* is a licence to render
self-scoped screens: attendance, tasks and goals all need a record to be about, and
`requireEmployee()` (`features/session/lib/guards.ts`) refuses them. Navigation filters the same
self-scoped items rather than offering links that lead to a refusal.

### Why `employment_inactive` is not `organization_suspended`

These are indistinguishable to a route guard and **opposite in meaning**. A terminated employee is
told their own employment has ended; the organization is still operating. Reporting it as a
suspended tenant is a false claim about their employer, and it points them at an administrator to
fix a problem that does not exist.

The record is retained rather than deleted — attendance, tasks and performance history must stay
reportable after someone leaves — so only access is withdrawn.

### Why the other states are not a dead end

A membership grants access in this system, not an employee row. A membership that is *not active*
grants nothing, and the four states above are the four ways that happens. Each says what is wrong
and what would resolve it, because a screen that only says "no" leaves the person with nothing to
do next.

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
client↔GoTrue password policy, session types, landing-page links, and — since 06.6 — the onboarding
schemas, slug generation, the rate limiter's window boundaries, and the agreement between the
timezone list the form offers and the validation it applies.

That last one is worth naming: the select is built from one list and validated by another, and
nothing in the type system connects them, so a zone can be rendered as an `<option>` and be rejected
on submit. `timezones.test.ts` asserts the two agree. It caught a bare `UTC` in the static fallback
list, which the accepted pattern requires a region segment for and which therefore could never be
selected — an option that always failed validation.

Database-side, `backend/supabase/tests/rls_policies.test.sql` runs **154 assertions** against the real
policies, including the provisioning function's grants, its validation, its atomicity, and the
tenant isolation of the tenant it creates. See [Database Reference.md](./Database%20Reference.md).

**Not covered by automated tests, and verified by hand:** token rotation, recovery email
delivery, the out-of-band OAuth flow, concurrent session refresh, and the end-to-end onboarding
journey against a live Supabase project. These need a running Supabase instance; PGlite does not
reproduce GoTrue.

## 11. Known limitations

- **The password policy is duplicated** between the client schema and `config.toml`, held together
  by a test rather than a shared source. A single source of truth would be better; the two systems
  cannot read each other's configuration.
- **No session management UI.** A user cannot see or revoke their own active sessions.
- **No multi-factor authentication.** GoTrue TOTP is available and unused.
- **Recovery requires the same device.** The link returns to the browser that requested it. The
  alternative — a code entry screen — is a separate flow, not a config change.
- **Onboarding has no email verification.** See §2b. The identity is created with
  `email_confirm: true` and signed in immediately, so there is no verification link, no
  `/verify-email` route and no resend flow yet. `ONBOARDING_LIMITS.resendVerification` exists for
  when there is one.
- **The onboarding rate limit is per instance and in-process.** It resets on deploy and on
  scale-to-zero, and a forged `x-forwarded-for` buys a fresh budget. Adequate for modest sign-up
  volume; not sufficient against a motivated attacker on a public endpoint. The replacement
  condition is recorded in `client/src/features/onboarding/lib/rate-limit.ts`.
- **Only the email path is rate limited, and only at the application layer.** A motivated attacker
  can still attempt sign-ins at `/login` without touching the onboarding limiter.
