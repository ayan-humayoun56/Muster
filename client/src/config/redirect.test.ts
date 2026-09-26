import { describe, expect, it } from "vitest";

import { sanitizeRedirectTarget } from "./redirect";
import { DEFAULT_AUTHENTICATED_ROUTE, PROTECTED_ROUTES } from "@/config/routes";

/**
 * The redirect sanitiser is the only place an attacker-supplied string decides where
 * a freshly authenticated user lands. These cases are the open-redirect shapes; each
 * one is written as the attack rather than as a description of the rule, so the
 * reason for the assertion survives the next edit.
 */
describe("sanitizeRedirectTarget", () => {
  it("keeps a known same-origin path", () => {
    expect(sanitizeRedirectTarget("/dashboard")).toBe("/dashboard");
  });

  it("keeps a sub-path of a known route", () => {
    // Detail screens do not exist yet, but a deep link into a module that does will,
    // and discarding it would drop the user on their home page instead.
    expect(sanitizeRedirectTarget("/people/employees/EMP-001")).toBe(
      "/people/employees/EMP-001",
    );
  });

  it("falls back when nothing is supplied", () => {
    expect(sanitizeRedirectTarget(null)).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    expect(sanitizeRedirectTarget(undefined)).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    expect(sanitizeRedirectTarget("")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
  });

  describe("rejects off-origin destinations", () => {
    it("rejects an absolute URL", () => {
      // The plain open redirect: a Muster link that lands on an attacker page carrying
      // the session that was just created.
      expect(sanitizeRedirectTarget("https://evil.example/harvest")).toBe(
        DEFAULT_AUTHENTICATED_ROUTE,
      );
    });

    it("rejects a protocol-relative URL", () => {
      // Browsers treat `//host` as absolute. A check that only looked for a scheme
      // would pass this, which is why it is tested separately.
      expect(sanitizeRedirectTarget("//evil.example")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    });

    it("rejects a backslash-prefixed URL", () => {
      // `/\evil.example` is normalised to `//evil.example` by browsers. Rejecting the
      // backslash outright is the only way to catch it before normalisation.
      expect(sanitizeRedirectTarget("/\\evil.example")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    });

    it("rejects a javascript: destination", () => {
      expect(sanitizeRedirectTarget("javascript:alert(1)")).toBe(
        DEFAULT_AUTHENTICATED_ROUTE,
      );
    });

    it("rejects a data: destination", () => {
      expect(sanitizeRedirectTarget("data:text/html,<script>alert(1)</script>")).toBe(
        DEFAULT_AUTHENTICATED_ROUTE,
      );
    });

    it("rejects a relative path with no leading slash", () => {
      // A leading slash is what makes the value a same-origin absolute path rather
      // than something resolved against the current directory.
      expect(sanitizeRedirectTarget("evil.example")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    });
  });

  describe("rejects destinations that would trap the user", () => {
    it("rejects the sign-in screen", () => {
      // The proxy bounces an authenticated user away from `/login`, so redirecting
      // there produces a loop: sign in → redirected to /login → bounced to the
      // dashboard → back again.
      expect(sanitizeRedirectTarget("/login")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    });

    it("rejects the password-reset screen", () => {
      // Same reason: the proxy would eject an authenticated visitor from it, and the
      // flow there is for a recovery session rather than a normal one.
      expect(sanitizeRedirectTarget("/reset-password")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    });

    it("rejects an unknown path", () => {
      // Redirecting to a route that does not exist renders a 404 immediately after a
      // successful sign-in, which reads as a failure and loses the user's context.
      expect(sanitizeRedirectTarget("/definitely-not-a-route")).toBe(
        DEFAULT_AUTHENTICATED_ROUTE,
      );
    });
  });

  it("accepts every declared protected route", () => {
    // Keeps the route table and the sanitiser in step: adding a route without adding
    // it here would silently discard deep links to it after sign-in.
    for (const route of Object.values(PROTECTED_ROUTES)) {
      expect(sanitizeRedirectTarget(route)).toBe(route);
    }
  });
});

/**
 * The organization switcher is the second caller, and it reaches this function with
 * a different threat model: the value is form data too, but arriving at the point
 * where the tenant cookie has just been rewritten. These assertions are here because
 * the switcher previously used its own `startsWith("/")` check, which passed every one
 * of these values.
 */
describe("the organization switcher redirect", () => {
  // The shape the switcher itself produces. A guard here that breaks this would send
  // every user to the dashboard after switching, which is a silent regression rather
  // than a loud failure.
  const sameOriginPath = "/people/employees";

  it("keeps the page the user switched from", () => {
    expect(sanitizeRedirectTarget(sameOriginPath)).toBe(sameOriginPath);
  });

  it("rejects a protocol-relative host", () => {
    // Passes `startsWith("/")`. A browser resolves this as `https://evil.example`, so
    // the user completes a real organization switch and is then sent off-site.
    expect(sanitizeRedirectTarget("//evil.example")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    expect(sanitizeRedirectTarget("//evil.example/people/employees")).toBe(
      DEFAULT_AUTHENTICATED_ROUTE,
    );
  });

  it("rejects a backslash host", () => {
    // Browsers normalise `\` to `/` in a URL path, so this is the same attack with a
    // different character. Rejecting outright is safer than normalising first.
    expect(sanitizeRedirectTarget("/\\evil.example")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
  });

  it("rejects an absolute URL", () => {
    for (const candidate of [
      "https://evil.example",
      "http://evil.example",
      "javascript:alert(1)",
    ]) {
      expect(sanitizeRedirectTarget(candidate)).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    }
  });

  it("falls back to the dashboard when no path was submitted", () => {
    // The switcher renders on every protected page, so a submit without a path is a
    // normal case, not a malformed request.
    expect(sanitizeRedirectTarget(undefined)).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    expect(sanitizeRedirectTarget(null)).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    expect(sanitizeRedirectTarget("")).toBe(DEFAULT_AUTHENTICATED_ROUTE);
  });
});
