import { ALL_PERMISSIONS, permissionSet, type Permission } from "./permissions";
import type { AppRole } from "./roles";

/**
 * The role → permission matrix.
 *
 * The single place a role's capabilities are defined. Everything else — the
 * sidebar, the route guards, the user menu — asks this table rather than
 * comparing role strings.
 *
 * ## How the columns were derived
 *
 * Each role's column mirrors the authorization predicates in
 * `backend/supabase/migrations/20260115110000_rls_helpers.sql`, so the interface
 * does not advertise capabilities the database will refuse:
 *
 *  - `private.is_hr_or_org_admin()` — sees every employee in the tenant.
 *  - `private.is_manager()` — supervisory roles; reaches only their own
 *    reporting tree, never the whole tenant.
 *  - `private.can_access_employee()` — self, own reporting tree, or tenant HR.
 *
 * Two asymmetries in the specification's reference matrix are resolved
 * conservatively, because in both cases the database is the more restrictive of
 * the two and the specification says not to weaken RLS to match the UI:
 *
 *  - **Managers do not receive `salary.view` or `audit.view`.** The reference
 *    matrix marks these "Controlled" for a manager. The implemented policies
 *    grant salary to self, HR and org admin only, and audit to HR, org admin and
 *    platform admin. "Controlled" is not "granted", so a manager is not given the
 *    permission here either.
 *  - **Employees get no `tasks.create`.** The reference matrix says "Limited".
 *    Task creation is not implemented in this step, so the honest answer is that
 *    an employee has no task-creation control yet, rather than a half-defined
 *    one. Revisit when the task module defines what an employee may originate.
 *
 * A note on `PLATFORM_SUPER_ADMIN`: it is granted every permission here, but only
 * when the user also has a row in `platform_admins`. See `resolvePermissions`.
 */
export const ROLE_PERMISSIONS: Readonly<Record<AppRole, ReadonlySet<Permission>>> = {
  /**
   * Platform operations.
   *
   * Reached only through `resolvePermissions`, which additionally requires a
   * `platform_admins` row. The set is therefore not consulted directly for a user
   * who merely holds the role string.
   */
  PLATFORM_SUPER_ADMIN: ALL_PERMISSIONS,

  /**
   * Full control of one tenant, including membership and settings.
   *
   * `PLATFORM_SUPER_ADMIN` is intentionally absent: an org admin cannot grant
   * themselves or anyone else platform scope. The database enforces the same rule
   * on `organization_members` writes.
   */
  ORGANIZATION_ADMIN: permissionSet(
    "employees.view",
    "employees.create",
    "employees.update",
    "employees.archive",
    "attendance.view_self",
    "attendance.view_team",
    "attendance.view_all",
    "attendance.create_self",
    "attendance.correct",
    "tasks.view_self",
    "tasks.view_team",
    "tasks.view_all",
    "tasks.create",
    "tasks.assign",
    "tasks.update",
    "tasks.approve",
    "leave.view_self",
    "leave.view_team",
    "leave.approve",
    "performance.view_self",
    "performance.view_team",
    "performance.view_all",
    "performance.review",
    "salary.view",
    "salary.manage",
    "organization.manage",
    "branches.manage",
    "departments.manage",
    "members.manage",
    "notifications.view",
    "audit.view",
    "ai.generate",
    "ai.view_reports",
  ),

  /**
   * People operations, including compensation.
   *
   * Deliberately narrower than the org admin: no `organization.manage`,
   * `branches.manage`, `departments.manage` or `members.manage`. Granting HR the
   * ability to restructure the tenant would make the two roles interchangeable,
   * and the database keeps the same distinction by giving them separate
   * predicates.
   */
  HR_ADMIN: permissionSet(
    "employees.view",
    "employees.create",
    "employees.update",
    "employees.archive",
    "attendance.view_self",
    "attendance.view_team",
    "attendance.view_all",
    "attendance.create_self",
    "attendance.correct",
    "tasks.view_self",
    "tasks.view_team",
    "tasks.view_all",
    "tasks.create",
    "tasks.assign",
    "tasks.update",
    "tasks.approve",
    "leave.view_self",
    "leave.view_team",
    "leave.approve",
    "performance.view_self",
    "performance.view_team",
    "performance.view_all",
    "performance.review",
    "salary.view",
    "salary.manage",
    "notifications.view",
    "audit.view",
    "ai.generate",
    "ai.view_reports",
  ),

  /**
   * Supervisory scope.
   *
   * `*_view_team` means the reporting tree, resolved by
   * `private.is_in_reporting_tree` — not the tenant. A manager is deliberately
   * given no organization-wide read, and no compensation or audit access.
   */
  MANAGER: permissionSet(
    "employees.view",
    "attendance.view_self",
    "attendance.view_team",
    "attendance.create_self",
    "attendance.correct",
    "tasks.view_self",
    "tasks.view_team",
    "tasks.view_all",
    "tasks.create",
    "tasks.assign",
    "tasks.update",
    "tasks.approve",
    "leave.view_self",
    "leave.view_team",
    "leave.approve",
    "performance.view_self",
    "performance.view_team",
    "performance.view_all",
    "performance.review",
    "notifications.view",
    "ai.view_reports",
  ),

  /**
   * Own records only.
   *
   * This is also the floor granted to a `PLATFORM_SUPER_ADMIN` who is not on the
   * platform allowlist, because holding the role string confers nothing.
   */
  EMPLOYEE: permissionSet(
    "attendance.view_self",
    "attendance.create_self",
    "tasks.view_self",
    "leave.view_self",
    "performance.view_self",
    "notifications.view",
  ),
};

/**
 * The baseline granted to any user with an active membership, regardless of role.
 *
 * Used as the floor for the `PLATFORM_SUPER_ADMIN` role when the allowlist row is
 * absent, so a stray role value can never *reduce* what an ordinary member can
 * see below what their membership entitles them to.
 */
export const MEMBERSHIP_BASELINE_PERMISSIONS = ROLE_PERMISSIONS.EMPLOYEE;

/**
 * The set granted to a role the matrix does not describe.
 *
 * Shared rather than constructed per call so the failure path allocates nothing and
 * so a caller comparing identity against it cannot be surprised by a fresh instance.
 */
export const NO_PERMISSIONS: ReadonlySet<Permission> = new Set();

/**
 * Resolve the effective permission set.
 *
 * Mirrors the database's two-factor platform-admin rule. `PLATFORM_SUPER_ADMIN` is a
 * membership role, and the schema comments are explicit that the role string alone
 * grants nothing: `private.is_platform_admin()` additionally requires a row in
 * `platform_admins`, which exists precisely so a role value can never become a global
 * bypass by accident. The application therefore has to apply the same conjunction, or
 * it would display platform-wide navigation to a user the database refuses to show
 * anything to.
 *
 * @param role            The caller's membership role in the current organization.
 * @param isPlatformAdmin Whether the caller has a `platform_admins` row. Read through
 *                        that table's own RLS policy, which permits a user to read
 *                        their own row and nothing else.
 */
export function resolvePermissions(
  role: AppRole,
  isPlatformAdmin: boolean,
): ReadonlySet<Permission> {
  if (role === "PLATFORM_SUPER_ADMIN") {
    // Role without the allowlist row: fall back to the baseline every active member
    // already has rather than to the full set.
    return isPlatformAdmin ? ALL_PERMISSIONS : MEMBERSHIP_BASELINE_PERMISSIONS;
  }

  // `?? NO_PERMISSIONS` rather than trusting the index.
  //
  // The record is typed as total, so TypeScript treats the lookup as infallible and
  // the fallback reads as dead code. It is not: the value can come from a database
  // row, and the enum in the schema is not the same type as `AppRole`. A role added
  // to PostgreSQL and deployed before this file is updated would otherwise return
  // `undefined` here, and the caller's `.has(...)` would throw — a crash on a code
  // path that runs before every route guard. Failing closed keeps a stale
  // application build denying access rather than erroring.
  return ROLE_PERMISSIONS[role] ?? NO_PERMISSIONS;
}

/**
 * Whether a permission set contains a capability.
 *
 * Returns `false` rather than throwing for an unknown string, so a typo in a
 * call site denies access instead of granting it. Unknown inputs must never fail
 * open.
 */
export function hasPermission(
  granted: ReadonlySet<Permission> | null | undefined,
  permission: Permission,
): boolean {
  if (!granted) return false;
  return granted.has(permission);
}

/**
 * Whether a permission set contains every listed capability.
 *
 * An empty requirement is **not** satisfied. `Array.prototype.every` is vacuously
 * true for an empty list, so the unguarded version returns `true` for a caller that
 * required nothing — which is precisely the bug a guard should not have. A caller
 * building its requirement list from configuration or a query result can easily
 * produce an empty array without intending to grant anything, and the failure is
 * silent: the route opens.
 *
 * Treating "nothing required" as "nothing granted" keeps this consistent with
 * `hasAnyPermission`, which already behaves that way because `some` is vacuously
 * false. Two functions with the same name shape must not disagree about the empty
 * case, or a caller cannot reason about either.
 */
export function hasAllPermissions(
  granted: ReadonlySet<Permission> | null | undefined,
  permissionsToCheck: readonly Permission[],
): boolean {
  if (permissionsToCheck.length === 0) return false;
  return permissionsToCheck.every((permission) => hasPermission(granted, permission));
}

/** Whether a permission set contains at least one listed capability. */
export function hasAnyPermission(
  granted: ReadonlySet<Permission> | null | undefined,
  permissionsToCheck: readonly Permission[],
): boolean {
  if (permissionsToCheck.length === 0) return false;
  return permissionsToCheck.some((permission) => hasPermission(granted, permission));
}
