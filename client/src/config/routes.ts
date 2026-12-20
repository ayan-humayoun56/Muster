/**
 * Application-wide path constants.
 *
 * One place that knows which routes exist, because three different consumers need
 * to agree on the list: the proxy (which prefixes require a session), the
 * navigation model (which items are permission-gated), and the auth pages
 * (which page to return to after signing in).
 *
 * Do not add routes for features that do not exist yet. A constant pointing at a
 * page that has not been built produces a 404 from a link the application
 * advertises, which reads as a bug to a user and as a lie to a reviewer.
 */

/** Public marketing site. */
export const APP_ROUTES = {
  home: "/",
} as const;

/**
 * Unauthenticated routes.
 *
 * These render outside the session guard. A signed-in visitor is redirected out
 * of them, because offering "Sign in" to someone who already has a session is
 * confusing and hides the real state.
 */
export const AUTH_ROUTES = {
  login: "/login",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  /**
   * Where an organization invitation sets the recipient's first password.
   *
   * The screen the reader ends up on. Reached by following the emailed link, which
   * lands on {@link AUTH_ROUTES.activationLink} first — see that entry for why the
   * two are separate routes.
   */
  activateAccount: "/activate-account",

  /**
   * The token-consuming endpoint the invitation email points at.
   *
   * A Route Handler rather than the page itself, for one reason: exchanging a
   * `token_hash` for a session writes cookies, and a Server Component may not write
   * cookies during a render. The handler performs the exchange, lands the session in
   * httpOnly cookies, and redirects to the screen — which then finds a session
   * already in place and renders the password form.
   *
   * It is a distinct URL from the screen so the token-bearing request is one that
   * ends in a redirect. The screen is then always reached without a live token in
   * the address bar, so a bookmarked or shared copy of it carries nothing usable.
   */
  activationLink: "/activate-account/link",
} as const;

/**
 * Authenticated area.
 *
 * The `/app` segment recommended in the specification is deliberately not part of
 * the URL. These are the product's own routes and a second literal segment that
 * merely restates the framework's directory name adds a level to every URL and
 * bookmark without describing anything. The route group that renders them is an
 * implementation detail.
 */
export const PROTECTED_ROUTES = {
  /**
   * The post-login landing, for every role.
   *
   * One entry rather than a role-to-route map: the dashboard renders what each
   * role can actually do rather than bouncing people between near-identical home
   * screens. A per-role mapping was tried and removed — it put `EMPLOYEE` on a
   * route that redirected back here, so a deep link could loop.
   */
  dashboard: "/dashboard",

  /** Personal work. Every role has at least these. */
  myTasks: "/my-work/tasks",
  myAttendance: "/my-work/attendance",
  myGoals: "/my-work/goals",

  /** Supervisory scope. */
  team: "/team",

  /** Workforce administration. */
  employees: "/people/employees",
  departments: "/people/departments",

  /**
   * The branches screen. **Not built yet** — there is no route for it.
   *
   * Declared anyway because the branch and department Server Actions revalidate it
   * after a write, and naming a path inline at each call site is how two of them
   * end up disagreeing. Revalidating a path with no page is harmless: it
   * invalidates a cache key that nothing reads.
   *
   * It is deliberately absent from `visibleNavigation`, so no link is offered and a
   * user cannot reach a 404. When the page is built, adding the nav item is the
   * only remaining step.
   */
  branches: "/people/branches",

  /** Performance. */
  reviews: "/performance/reviews",
  reports: "/performance/reports",

  /** Operations. */
  leave: "/operations/leave",
  notifications: "/operations/notifications",

  /** Organization administration. */
  organization: "/administration/organization",
  settings: "/administration/settings",
  auditLog: "/administration/audit",

  /** Self-service. */
  profile: "/profile",
} as const;

/**
 * Public onboarding.
 *
 * Separate from both {@link AUTH_ROUTES} and {@link PROTECTED_ROUTES} because it is
 * genuinely public, and because that distinction has a consequence worth being
 * explicit about.
 *
 * A visitor who already has a session may open this page, and the form will work —
 * but it is not added to `AUTH_ROUTE_PATHS`, so the proxy does **not** bounce them.
 * That omission is deliberate and load-bearing:
 *
 *  - The proxy runs on Server Action POSTs as well as on navigations. If this path
 *    were an auth path, then the POST that finishes signup would be answered with a
 *    redirect to the dashboard, because by then the action has written a session.
 *    `useActionState` would never receive its result and the success screen would
 *    never render. The person would be redirected and would never be told their
 *    organization was created.
 *
 * Instead the *page* handles a signed-in visitor: it renders a short notice with a
 * link into the workspace rather than a form. That is a better answer than a
 * redirect anyway — somebody who reaches this page while signed in is usually
 * looking for a way to create another organization, and silently throwing them
 * somewhere else is less helpful than saying what is happening.
 *
 * The duplicate-suppression for that case is the unique auth email rather than a
 * route rule: a second organization from the same address is refused by
 * `auth.users`, and answered neutrally.
 */
export const ONBOARDING_ROUTES = {
  createOrganization: "/organization/create",
} as const;

/**
 * Shown when a session is valid but the current role may not open the route.
 *
 * A real route with a real explanation, rather than a silent redirect to the
 * dashboard, so the reason a page is unavailable is visible instead of guessed
 * at.
 */
export const ACCESS_DENIED_ROUTE = "/access-denied";

/**
 * The screen shown to a valid session that has no usable workspace.
 *
 * ## Why this is a route and not a branch in the protected layout
 *
 * The obvious arrangement is a layout that checks the context and returns the
 * account-state screen instead of its children. It does not work, because the pages
 * inside that layout also call `requireAppContext`, which has to redirect the same
 * incomplete states somewhere — and the only somewhere inside the layout is the route
 * that is already redirecting. That is a redirect loop, and it reaches production as
 * an infinitely spinning page rather than as an error.
 *
 * Moving the state out of the guarded area fixes it: the protected layout redirects
 * *out* of itself, `requireAppContext` redirects to the same place, and the screen
 * cannot be re-entered through a guard. One place decides what an incomplete account
 * sees.
 *
 * ## Why one route rather than one per status
 *
 * The statuses differ only in wording, and the wording is the whole content. Three
 * routes would mean three files that each re-resolve the context and have to agree
 * about which statuses exist, in exchange for URLs nobody links to. So the page
 * branches on the real status and the helper exists purely to give the layout and the
 * guard a single shared target — including a default for a status added later, which
 * is the case that would otherwise fall through to an unloadable dashboard.
 */
export const ACCOUNT_ROUTES = {
  index: "/account",
} as const;

export type AccountRoute = (typeof ACCOUNT_ROUTES)[keyof typeof ACCOUNT_ROUTES];

/**
 * Where a context that is not `ready` is sent.
 *
 * Declared here, beside the routes, so the mapping between a status and a screen is
 * data rather than a `switch` duplicated in the layout and in the guard. The two
 * would otherwise drift, and the drift would compile.
 */
export function accountRouteForStatus(status: string): AccountRoute {
  // The status is accepted so a future per-state screen is a change to this
  // function alone, and so a caller cannot be tempted to inline its own mapping at
  // a second call site. Every status currently resolves to the same screen, which
  // is why the parameter is unused in the body — the `void` documents that
  // deliberately rather than leaving a reader to wonder if it was forgotten.
  void status;
  return ACCOUNT_ROUTES.index;
}

export type AuthRoute = (typeof AUTH_ROUTES)[keyof typeof AUTH_ROUTES];
export type OnboardingRoute = (typeof ONBOARDING_ROUTES)[keyof typeof ONBOARDING_ROUTES];
export type ProtectedRoute = (typeof PROTECTED_ROUTES)[keyof typeof PROTECTED_ROUTES];

/* -------------------------------------------------------------------------
 * Routes built from an identifier
 * ------------------------------------------------------------------------- */

/**
 * One employee's profile.
 *
 * Built by function rather than held as a constant because the identifier is a
 * parameter. Two things follow from doing it this way instead of interpolating at
 * each call site.
 *
 * The id is validated as a uuid *before* it is placed in a path. A record id
 * reaching here came from a search result or a link, and this is the boundary where
 * a value that is not an identifier is turned away — without it, `../../settings`
 * as an id produces a path outside this section, and the application would follow
 * it. That is not an open redirect to another origin, but it is the app navigating
 * somewhere its author did not intend, which is the same class of mistake.
 *
 * The same function serves the list route's row link and the action's
 * `revalidatePath`, so the two cannot name different URLs.
 */
export function employeeRoute(employeeId: string): string {
  return `${PROTECTED_ROUTES.employees}/${assertUuid(employeeId)}`;
}

/** The edit form for one employee. */
export function employeeEditRoute(employeeId: string): string {
  return `${employeeRoute(employeeId)}/edit`;
}

/** The new-employee form. */
export function employeeCreateRoute(): string {
  return `${PROTECTED_ROUTES.employees}/new`;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(value: string): string {
  if (!UUID_PATTERN.test(value)) {
    throw new Error("Route identifier is not a uuid.");
  }
  return value;
}

/** Every route that requires an authenticated session. */
export const PROTECTED_ROUTE_PATHS: readonly string[] = Object.values(PROTECTED_ROUTES);

/** Every route reachable without a session. */
export const AUTH_ROUTE_PATHS: readonly string[] = Object.values(AUTH_ROUTES);

/**
 * Whether a path needs a session but renders no application frame of its own.
 *
 * Two cases, both of which must not be served to someone with no session:
 *
 *  - **The account screen** has no sidebar, no navigation and no data, but it
 *    describes a session that exists. Redirecting it early means a signed-out
 *    visitor never reaches a server component that would have to bounce them anyway.
 *  - **The access-denied screen** renders inside the protected layout, so the
 *    layout's context check would catch it — but only after a database round trip.
 *    Listing it here means the proxy answers first, like every other protected path.
 *    It is deliberately *not* a member of `PROTECTED_ROUTES`: that table describes
 *    routes carrying application data, and this one carries none.
 */
export function requiresSession(pathname: string): boolean {
  return (
    isProtectedPath(pathname) ||
    pathname === ACCESS_DENIED_ROUTE ||
    matchesAny(pathname, Object.values(ACCOUNT_ROUTES))
  );
}

/**
 * Whether a path is inside the authenticated area.
 *
 * Prefix matching on a path *segment* boundary, so `/dashboard` matches but
 * `/dashboard-settings` does not. A naive `pathname.startsWith("/app")` would
 * also capture unrelated future routes sharing a prefix.
 */
export function isProtectedPath(pathname: string): boolean {
  return matchesAny(pathname, PROTECTED_ROUTE_PATHS);
}

/** Whether a path is one of the unauthenticated auth screens. */
export function isAuthPath(pathname: string): boolean {
  return matchesAny(pathname, AUTH_ROUTE_PATHS);
}

function matchesAny(pathname: string, candidates: readonly string[]): boolean {
  return candidates.some(
    (candidate) => pathname === candidate || pathname.startsWith(`${candidate}/`),
  );
}

/**
 * Where to send a visitor who signs in successfully, or who is bounced off an
 * auth screen while already signed in.
 *
 * A caller may pass the path they were originally heading for so a deep link
 * survives the sign-in detour. Only same-origin, absolute-path values are
 * honoured — see `sanitizeRedirectTarget` in the auth actions, which rejects
 * anything else rather than trusting the query string. An open redirect here
 * would hand an attacker a credible phishing link on this domain.
 */
export const DEFAULT_AUTHENTICATED_ROUTE = PROTECTED_ROUTES.dashboard;
