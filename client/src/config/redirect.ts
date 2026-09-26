import {
  AUTH_ROUTES,
  DEFAULT_AUTHENTICATED_ROUTE,
  PROTECTED_ROUTES,
} from "./routes";

/**
 * Choose where to send a user after authenticating.
 *
 * ## Why this is validated
 *
 * `redirectTo` arrives from a query string, which means it arrives from whoever
 * crafted the link. Forwarded unchecked it is an open redirect: an attacker sends
 * a legitimate-looking Muster link that lands the victim on a page built to
 * harvest the session that was just created. That is why the only accepted
 * shapes are a same-origin absolute path or one of this application's own known
 * routes.
 *
 * Rejecting `//evil.example` and `/\evil.example` matters as much as rejecting
 * `https://evil.example`: browsers treat a protocol-relative URL as absolute, so
 * a check that only looked for a scheme would pass them.
 *
 * ## Why this lives in `config` rather than in a feature
 *
 * It depends only on the route tables beside it, and two features need it: the
 * sign-in action, and the organization switcher (which redirects after rewriting
 * the tenant cookie). The `auth` feature already imports from `session`, so
 * exporting this from `auth` and importing it into `session` would have closed a
 * cycle between the two modules. It is route safety, not authentication, and it sits
 * with the routes it validates.
 *
 * It is a pure function in a plain module, which is also what makes it directly
 * unit-testable. It deliberately does not live in a `"use server"` file: such a
 * module may only export async functions, and Next responds to any other export by
 * pulling the whole module — and everything it imports — into the browser graph.
 */
export function sanitizeRedirectTarget(candidate: string | null | undefined): string {
  if (!candidate) return DEFAULT_AUTHENTICATED_ROUTE;

  // Only same-origin absolute paths. A backslash is treated as a slash by
  // browsers, so it is rejected outright rather than normalised.
  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.includes("\\")) {
    return DEFAULT_AUTHENTICATED_ROUTE;
  }

  // Never bounce someone back to a sign-in screen, which would loop: the proxy
  // redirects an authenticated user away from /login, the action redirects back
  // to /login.
  if (candidate === AUTH_ROUTES.login) return DEFAULT_AUTHENTICATED_ROUTE;

  // Only destinations this application actually has. An unknown path would render
  // a 404 immediately after a successful login, which reads as a failure.
  const known = new Set<string>([...Object.values(PROTECTED_ROUTES)]);
  const isKnown = [...known].some(
    (route) => candidate === route || candidate.startsWith(`${route}/`),
  );

  return isKnown ? candidate : DEFAULT_AUTHENTICATED_ROUTE;
}
