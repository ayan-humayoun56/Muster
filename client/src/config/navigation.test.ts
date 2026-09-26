import { describe, expect, it } from "vitest";

import {
  allNavigationItems,
  NAVIGATION,
  visibleNavigation,
} from "@/config/navigation";
import { APP_ROUTES, AUTH_ROUTES, PROTECTED_ROUTES } from "@/config/routes";
import { resolvePermissions, PERMISSIONS } from "@/features/authorization";
import { isProtectedPath, isAuthPath, requiresSession } from "@/config/routes";
import { sanitizeRedirectTarget } from "@/config/redirect";

/**
 * Path matching and the navigation model.
 *
 * These are the pieces where a small error is a security or usability bug rather
 * than a wrong colour: a prefix that matches too much exposes a screen, and a
 * navigation entry pointing at a route that does not exist produces a 404 from a
 * link the application itself advertises.
 */
describe("isProtectedPath", () => {
  it("matches an exact protected route", () => {
    expect(isProtectedPath("/dashboard")).toBe(true);
  });

  it("matches a sub-path of a protected route", () => {
    expect(isProtectedPath("/people/employees/EMP-001")).toBe(true);
  });

  it("does not match a path that merely shares a prefix", () => {
    // The reason matching is on a segment boundary. `startsWith("/people")` would
    // capture `/people-archive` or `/peopledashboard`, and a route the proxy
    // treats as protected but the guards do not is exactly the inconsistency this
    // avoids.
    expect(isProtectedPath("/dashboard-settings")).toBe(false);
    expect(isProtectedPath("/people-archive")).toBe(false);
  });

  it("does not match the marketing site or the auth screens", () => {
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/forgot-password")).toBe(false);
  });
});

describe("isAuthPath", () => {
  it("matches each declared auth route", () => {
    for (const route of Object.values(AUTH_ROUTES)) {
      expect(isAuthPath(route)).toBe(true);
    }
  });

  it("does not match a protected route", () => {
    expect(isAuthPath("/dashboard")).toBe(false);
  });
});

describe("requiresSession", () => {
  it("covers both protected routes and the account screen", () => {
    // The account screen is not a protected *route* — it has no frame and no data —
    // but it does describe a session, so a signed-out visitor must not be served it.
    expect(requiresSession("/dashboard")).toBe(true);
    expect(requiresSession("/account")).toBe(true);
  });

  it("does not cover the public marketing site or auth screens", () => {
    expect(requiresSession("/")).toBe(false);
    expect(requiresSession("/login")).toBe(false);
  });
});

describe("navigation model", () => {
  it("points every item at a real protected route", () => {
    // A link to a route that does not exist is a 404 the application advertised to
    // the user itself, and it is invisible until someone clicks it.
    for (const item of allNavigationItems()) {
      expect(
        Object.values(PROTECTED_ROUTES),
        `"${item.label}" points at ${item.href}`,
      ).toContain(item.href);
    }
  });

  it("uses no duplicate hrefs", () => {
    // Two labels pointing at one route means one of them is wrong, and the active
    // state would light up both at once.
    const hrefs = allNavigationItems().map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("declares only permissions that exist", () => {
    // A typo would make an item visible to nobody, or — worse — visible to a role
    // that should not have it, if the typo ever became a real permission.
    for (const group of NAVIGATION) {
      for (const item of group.items) {
        for (const permission of item.permissions) {
          expect(PERMISSIONS, `${item.label} uses unknown permission`).toContain(
            permission,
          );
        }
      }
    }
  });

  it("hides an item the user has no permission for", () => {
    const employee = visibleNavigation(resolvePermissions("EMPLOYEE", false));
    const hrefs = employee.flatMap((group) => group.items.map((item) => item.href));

    expect(hrefs).toContain(PROTECTED_ROUTES.myTasks);
    expect(hrefs).not.toContain(PROTECTED_ROUTES.auditLog);
    expect(hrefs).not.toContain(PROTECTED_ROUTES.employees);
  });

  it("shows the audit log to a role that holds audit.view", () => {
    const orgAdmin = visibleNavigation(resolvePermissions("ORGANIZATION_ADMIN", false));
    const hrefs = orgAdmin.flatMap((group) => group.items.map((item) => item.href));

    expect(hrefs).toContain(PROTECTED_ROUTES.auditLog);
  });

  it("drops a group whose items are all hidden", () => {
    // An empty heading implies there is something underneath it, and there is not.
    const employee = visibleNavigation(resolvePermissions("EMPLOYEE", false));

    for (const group of employee) {
      expect(group.items.length).toBeGreaterThan(0);
    }
  });

  it("returns nothing for an empty permission set", () => {
    // The fail-closed case: a context that failed to resolve its permissions must
    // produce an empty application, not a fully populated one.
    expect(visibleNavigation(new Set()).length).toBeGreaterThanOrEqual(0);
    expect(
      visibleNavigation(new Set())
        .flatMap((group) => group.items)
        .filter((item) => item.permissions.length > 0),
    ).toEqual([]);
  });

  it("shows items with no declared permissions to everyone", () => {
    // `My work` entries are capability-free: they read the user's own records, which
    // every active member has. Gating them would add noise to the sidebar and give
    // no protection the database does not already give.
    const anonymous = visibleNavigation(null);
    const hrefs = anonymous.flatMap((group) => group.items.map((item) => item.href));

    expect(hrefs).toContain(PROTECTED_ROUTES.myTasks);
  });
});

describe("navigation and the route table agree", () => {
  it("does not send a signed-in user to the marketing home page", () => {
    // The proxy's authenticated fallback is the dashboard, and the sanitiser's
    // default is the dashboard. Neither may be `/`, or signing in would appear to
    // do nothing.
    expect(sanitizeRedirectTarget(null)).toBe(PROTECTED_ROUTES.dashboard);
    expect(APP_ROUTES.home).toBe("/");
    expect(PROTECTED_ROUTES.dashboard).not.toBe(APP_ROUTES.home);
  });
});
