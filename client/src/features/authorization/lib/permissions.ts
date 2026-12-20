/**
 * Application permissions.
 *
 * A permission is a verb the interface can ask about — "may this person open the
 * employee directory?" — so that screens and navigation declare intent rather
 * than testing role strings. `if (role === "HR_ADMIN")` scattered across
 * components drifts out of sync with the matrix within a few commits; a call to
 * `hasPermission("employees.create")` stays correct when a role changes.
 *
 * ## This is a UX model, not a security boundary
 *
 * Permissions decide what the application *offers*. They never decide what the
 * user can *read*: every read is filtered by the Row Level Security policies in
 * `backend/supabase/migrations/20260115120000_rls_policies.sql`. Two consequences
 * are load-bearing:
 *
 *  1. Where this matrix is broader than the policies, the policies win. The
 *     application may show a control that then fails, and the correct fix is to
 *     narrow the policy discussion or the matrix — never to loosen a policy so a
 *     control renders.
 *  2. Where this matrix is *narrower* than the policies, the user is merely not
 *     offered the capability. That is the safe direction to be wrong in, and it
 *     is the direction most of the conservative entries below take.
 *
 * Server Actions and Route Handlers call `requirePermission` as a second,
 * independent check so a caller cannot reach an action by posting to it directly.
 */
export const PERMISSIONS = [
  // --- People -------------------------------------------------------------
  "employees.view",
  "employees.create",
  "employees.update",
  "employees.archive",

  // --- Attendance ---------------------------------------------------------
  "attendance.view_self",
  "attendance.view_team",
  "attendance.view_all",
  "attendance.create_self",
  "attendance.correct",

  // --- Tasks --------------------------------------------------------------
  "tasks.view_self",
  "tasks.view_team",
  "tasks.view_all",
  "tasks.create",
  "tasks.assign",
  "tasks.update",
  "tasks.approve",

  // --- Leave --------------------------------------------------------------
  "leave.view_self",
  "leave.view_team",
  "leave.approve",

  // --- Performance --------------------------------------------------------
  "performance.view_self",
  "performance.view_team",
  "performance.view_all",
  "performance.review",

  // --- Compensation -------------------------------------------------------
  "salary.view",
  "salary.manage",

  // --- Organization -------------------------------------------------------
  "organization.manage",
  "branches.manage",
  "departments.manage",
  "members.manage",

  // --- Platform -----------------------------------------------------------
  "audit.view",

  // --- Notifications ------------------------------------------------------
  "notifications.view",

  // --- AI -----------------------------------------------------------------
  "ai.generate",
  "ai.view_reports",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Every permission, as a set.
 *
 * Used only for the platform administrator, who is the one role the matrix
 * treats as unrestricted. Built from `PERMISSIONS` rather than restated, so a new
 * permission cannot be added and then quietly withheld from this role.
 */
export const ALL_PERMISSIONS: ReadonlySet<Permission> = new Set(PERMISSIONS);

/**
 * Build a permission set.
 *
 * Exported so tests and future feature modules can assemble an expected set
 * without repeating `new Set([...])` and losing the literal type that keeps
 * `hasPermission` honest.
 */
export function permissionSet(...values: Permission[]): ReadonlySet<Permission> {
  return new Set(values);
}
