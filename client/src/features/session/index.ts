/**
 * Public interface for the session feature.
 *
 * This is the only module a feature should need to resolve "who is this, in which
 * organization, with what role and permissions". Components do not query Supabase
 * and do not read cookies; they ask here.
 *
 * Server-only by design. The context is derived from the user's session, and a
 * client-side re-implementation of it would be a second, unverifiable
 * authorization path — the exact failure mode the layering exists to prevent.
 */

export {
  BLOCKED_EMPLOYEE_STATUSES,
  isActiveEmployment,
  isWorkspaceContext,
  resolveDisplayName,
} from "./types";
export type {
  AppContext,
  AuthenticatedBase,
  Employee,
  EmployeeStatus,
  InactiveEmploymentContext,
  Membership,
  MembershipRecord,
  MissingEmployeeContext,
  Organization,
  PendingMembershipContext,
  Profile,
  ReadyContext,
  SessionUser,
  SuspendedOrganizationContext,
  UnauthenticatedContext,
  WorkspaceContext,
} from "./types";

export {
  getAppContext,
  requireAllPermissions,
  requireAnyPermission,
  requireAppContext,
  requireEmployee,
  requirePermission,
  requireRole,
  requireUser,
} from "./lib/guards";

export {
  clearOrganizationCookie,
  getOrganizationCookie,
  ORGANIZATION_COOKIE,
  setOrganizationCookie,
} from "./lib/context";
