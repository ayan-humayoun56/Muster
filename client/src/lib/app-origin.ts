/**
 * The application's own origin, for building links it will send or redirect to.
 *
 * ## Why this is a module and not an inline expression
 *
 * Three places need it — the password reset action, the activation Route Handler,
 * and anything else that has to name this application in a URL it hands to a
 * browser. They are the *same* value, and the reason it has to be the same value is
 * the auth server's redirect allow-list: GoTrue compares the URL it is asked to
 * redirect to against that list, so if the link in an email and the link the
 * handler redirects to were built from different sources, activation would fail for
 * one of them and for no visible reason.
 *
 * ## Why configuration, not the request
 *
 * The `Host` header is attacker-controlled. A redirect target built from the
 * incoming request's host is an open redirect, and here it would be a particularly
 * bad one: the session cookie has just been written, so the attacker would be
 * choosing where a freshly authenticated user lands. This reads configuration only.
 *
 * The localhost fallback is for `pnpm dev` with no `.env`, and it is deliberately
 * an absolute origin rather than a relative path — `new URL("/activate-account", "")`
 * throws, and a relative redirect cannot carry the `state` the screen needs to
 * explain what happened.
 *
 * Not marked `server-only`, because `process.env.NEXT_PUBLIC_*` is readable in the
 * browser by definition and the value is not a secret. The constant lives in a
 * module of its own so that neither import drags a `"use server"` module's actions
 * into the other — which is what happens if this helper is imported from
 * `password.ts`, where it currently lives as a private function.
 */
export function getAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;

  if (configured) return configured.replace(/\/$/, "");

  return "http://localhost:3000";
}

/**
 * An absolute URL within this application.
 *
 * Takes a path that is one of the route constants rather than an arbitrary string,
 * so a caller cannot pass something absolute and turn this into an open redirect by
 * accident: a leading `//` or a scheme would make `new URL` ignore the base origin
 * and the result would leave the site.
 */
export function appUrl(path: string): URL {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("appUrl expects an application path.");
  }

  return new URL(path, getAppOrigin());
}
