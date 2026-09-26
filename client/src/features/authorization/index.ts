/**
 * Public interface for the authorization feature.
 *
 * Application code imports from here. The matrix and the role list are internal
 * so a change to the model is a deliberate edit in one place rather than a
 * refactor spread across every call site.
 */

export {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  MEMBERSHIP_BASELINE_PERMISSIONS,
  NO_PERMISSIONS,
  resolvePermissions,
  ROLE_PERMISSIONS,
} from "./lib/role-permissions";
export { ALL_PERMISSIONS, PERMISSIONS, permissionSet } from "./lib/permissions";
export type { Permission } from "./lib/permissions";
export {
  ACTIVE_MEMBERSHIP_STATUS,
  APP_ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from "./lib/roles";
export type { AppRole } from "./lib/roles";
