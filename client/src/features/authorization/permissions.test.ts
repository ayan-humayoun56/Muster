import { describe, expect, it } from "vitest";

import {
  ALL_PERMISSIONS,
  APP_ROLES,
  MEMBERSHIP_BASELINE_PERMISSIONS,
  NO_PERMISSIONS,
  PERMISSIONS,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  permissionSet,
  resolvePermissions,
  ROLE_PERMISSIONS,
} from "@/features/authorization";
import type { Permission } from "@/features/authorization";

/**
 * The permission model is the part of this codebase where a mistake is a security
 * bug rather than a wrong colour, so it is tested as behaviour rather than as a
 * snapshot of the current values. Several assertions below describe what must *not*
 * change, and say so — they are the ones a future role-matrix edit is most likely to
 * break by accident.
 */
describe("resolvePermissions", () => {
  it("grants nothing to a role the matrix does not describe", () => {
    // A role that is not in the matrix must fail closed. A default set here would be
    // an escalation path: a role added to the PostgreSQL enum and deployed before
    // this file is updated would otherwise produce a user with permissions nobody
    // chose — or a thrown TypeError, which is the bug this fallback exists to stop.
    const permissions = resolvePermissions("NOT_A_ROLE" as never, false);

    expect(permissions).toBe(NO_PERMISSIONS);
    expect(permissions.size).toBe(0);
  });

  it("grants the full set to a platform administrator holding the allowlist row", () => {
    // The one role the matrix treats as unrestricted. Both arguments are required:
    // the role string alone is never sufficient.
    expect(resolvePermissions("PLATFORM_SUPER_ADMIN", true)).toEqual(ALL_PERMISSIONS);
  });

  it("withholds everything from a platform super admin with no allowlist row", () => {
    // The two-factor rule. Without the `platform_admins` row the role string confers
    // nothing, and the account falls back to the membership baseline rather than to
    // nothing at all — a stray role value must not *reduce* an ordinary member below
    // what their membership already entitles them to.
    expect(resolvePermissions("PLATFORM_SUPER_ADMIN", false)).toEqual(
      MEMBERSHIP_BASELINE_PERMISSIONS,
    );
    expect(resolvePermissions("PLATFORM_SUPER_ADMIN", false).has("salary.view")).toBe(
      false,
    );
  });

  it("does not grant compensation or audit access to a manager", () => {
    // Stated as a prohibition rather than as the manager's exact permission list, so
    // adding a new permission to the manager does not fail this test for the wrong
    // reason — but removing one of these does.
    const permissions = resolvePermissions("MANAGER", false);

    expect(permissions.has("salary.view")).toBe(false);
    expect(permissions.has("salary.manage")).toBe(false);
    expect(permissions.has("audit.view")).toBe(false);
  });

  it("does not grant task creation to an employee", () => {
    // An employee consumes and completes their own work. Who may originate it is a
    // separate question, and granting it to everyone would mean every employee could
    // create a task assigned to anyone.
    expect(resolvePermissions("EMPLOYEE", false).has("tasks.create")).toBe(false);
  });

  it("does not grant organization administration to an employee or a manager", () => {
    for (const role of ["EMPLOYEE", "MANAGER"] as const) {
      const permissions = resolvePermissions(role, false);

      expect(permissions.has("organization.manage")).toBe(false);
      expect(permissions.has("members.manage")).toBe(false);
      expect(permissions.has("branches.manage")).toBe(false);
    }
  });

  it("does not grant any compensation permission below organization admin", () => {
    // Compensation is the most sensitive table in the schema, separated out
    // specifically so RLS can scope it tightly. The application matrix must not be
    // more permissive than that separation assumes.
    for (const role of ["EMPLOYEE", "MANAGER"] as const) {
      expect(resolvePermissions(role, false).has("salary.view")).toBe(false);
    }
  });

  it("grants self-scoped attendance to an employee", () => {
    const permissions = resolvePermissions("EMPLOYEE", false);

    expect(permissions.has("attendance.view_self")).toBe(true);
    expect(permissions.has("attendance.correct")).toBe(false);
  });

  it("grants a manager team scope but not the org-wide one", () => {
    const permissions = resolvePermissions("MANAGER", false);

    expect(permissions.has("attendance.view_team")).toBe(true);
    expect(permissions.has("attendance.view_all")).toBe(false);
  });
});

describe("ROLE_PERMISSIONS", () => {
  it("defines an entry for every role the application declares", () => {
    // A role present in `APP_ROLES` but missing from the matrix resolves to nothing
    // at runtime, which is safe but silent. This makes the omission a test failure.
    for (const role of APP_ROLES) {
      expect(Object.keys(ROLE_PERMISSIONS)).toContain(role);
    }
  });

  it("contains no role that is not declared in APP_ROLES", () => {
    // The reverse direction: an entry for a role the application does not know about
    // is dead configuration that will mislead the next reader.
    for (const role of Object.keys(ROLE_PERMISSIONS)) {
      expect(APP_ROLES).toContain(role);
    }
  });

  it("references only permissions that exist", () => {
    // A typo in a permission string is invisible at runtime — `hasPermission` would
    // simply never match it — so the grant would silently do nothing.
    for (const [role, granted] of Object.entries(ROLE_PERMISSIONS)) {
      for (const permission of granted) {
        expect(PERMISSIONS, `${role} grants unknown permission`).toContain(permission);
      }
    }
  });

  it("gives every role at least one permission", () => {
    // A role with nothing cannot sign in and do anything, which is never intended and
    // always a mistake in the matrix.
    for (const [role, granted] of Object.entries(ROLE_PERMISSIONS)) {
      expect(granted.size, `${role} has no permissions`).toBeGreaterThan(0);
    }
  });
});

describe("hasPermission", () => {
  const employee = resolvePermissions("EMPLOYEE", false);

  it("recognises a granted permission", () => {
    expect(hasPermission(employee, "attendance.view_self")).toBe(true);
  });

  it("refuses a permission that was not granted", () => {
    expect(hasPermission(employee, "salary.view")).toBe(false);
  });

  it("refuses everything when given an empty set", () => {
    expect(hasPermission(permissionSet(), "attendance.view_self")).toBe(false);
  });

  it("refuses everything when given null or undefined", () => {
    // The failure mode that matters: a component that forgets to resolve permissions
    // gets an empty set rather than a default-allow, so the interface degrades to
    // showing nothing instead of showing everything.
    expect(hasPermission(null, "attendance.view_self")).toBe(false);
    expect(hasPermission(undefined, "attendance.view_self")).toBe(false);
  });
});

describe("hasAnyPermission and hasAllPermissions", () => {
  const manager = resolvePermissions("MANAGER", false);

  it("hasAnyPermission is satisfied by a single match", () => {
    expect(
      hasAnyPermission(manager, ["salary.view", "tasks.view_team"]),
    ).toBe(true);
  });

  it("hasAnyPermission is unsatisfied when nothing matches", () => {
    expect(hasAnyPermission(manager, ["salary.view", "audit.view"])).toBe(false);
  });

  it("hasAnyPermission is unsatisfied by an empty requirement", () => {
    // An empty list means "no requirement stated". Treating it as satisfied would let
    // a caller with an unbuilt permission list through every guard.
    expect(hasAnyPermission(manager, [])).toBe(false);
  });

  it("hasAllPermissions requires every entry", () => {
    expect(
      hasAllPermissions(manager, ["tasks.view_team", "tasks.view_self"]),
    ).toBe(true);

    expect(
      hasAllPermissions(manager, ["tasks.view_team", "salary.view"]),
    ).toBe(false);
  });

  it("hasAllPermissions is unsatisfied by an empty requirement", () => {
    expect(hasAllPermissions(manager, [])).toBe(false);
  });

  it("both refuse a null permission set", () => {
    expect(hasAnyPermission(null, ["tasks.view_team"])).toBe(false);
    expect(hasAllPermissions(null, ["tasks.view_team"])).toBe(false);
  });
});

describe("permissionSet", () => {
  it("builds a set that reports exactly what it was given", () => {
    const set = permissionSet("attendance.view_self", "tasks.view_team");

    expect(set.has("attendance.view_self" as Permission)).toBe(true);
    expect(set.has("tasks.view_team" as Permission)).toBe(true);
    expect(set.has("salary.view" as Permission)).toBe(false);
  });
});
