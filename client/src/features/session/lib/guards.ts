import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import {
  ACCESS_DENIED_ROUTE,
  AUTH_ROUTES,
  accountRouteForStatus,
} from "@/config/routes";
import { hasAllPermissions, hasAnyPermission, hasPermission } from "@/features/authorization/lib/role-permissions";
import type { Permission } from "@/features/authorization/lib/permissions";
import type { AppRole } from "@/features/authorization/lib/roles";
import { resolveAppContext } from "@/features/session/lib/context";
import type {
  AppContext,
  ReadyContext,
  WorkspaceContext,
} from "@/features/session/types";
import { isWorkspaceContext } from "@/features/session/types";

/**
 * The application context, resolved once per request.
 *
 * `cache` gives request-scoped memoisation, which matters because the shell
 * layout, the sidebar, the top bar and the page itself all need the same answer.
 * Without it the context would be re-read — and the database re-queried — several
 * times per navigation. The scope is deliberately a request, not a module, so one
 * user's context can never be served to another.
 *
 * `cache` from React is used rather than a module-level variable for exactly that
 * reason: a module-level cache would leak across requests.
 */
export const getAppContext = cache(resolveAppContext);

/**
 * The signed-in user, or a redirect to the login screen.
 *
 * For server components and Server Actions on routes that require a session but
 * no specific capability. The redirect target keeps the current path so the user
 * lands where they were trying to go.
 */
export async function requireUser(): Promise<AppContext> {
  const context = await getAppContext();

  if (context.status === "unauthenticated") {
    redirect(AUTH_ROUTES.login);
  }

  return context;
}

/**
 * A context that has reached the working application.
 *
 * Accepts `no_employee` as well as `ready`, because a membership is what grants
 * access and an administrator who is not on the payroll has no employee record by
 * design. Blocking that state here would make it impossible for the first
 * organization administrator to reach the employee roster — the one screen that
 * creates the record they are missing. Pages that are *about* the caller's own
 * record use {@link requireEmployee} instead.
 *
 * The statuses this function does redirect — `pending_membership`,
 * `organization_suspended`, `employment_inactive` — are genuinely unusable, and
 * they are sent to the account screen outside the protected layout. The redirect
 * leaves the guarded area entirely, so it cannot re-enter through here; redirecting
 * to the dashboard instead would loop, because the dashboard is itself a page
 * inside the layout that has to redirect.
 *
 * Failing closed: `isWorkspaceContext` is a closed union check, so a status added
 * later is treated as not-usable rather than as usable.
 */
export async function requireAppContext(): Promise<WorkspaceContext> {
  const context = await requireUser();

  if (!isWorkspaceContext(context)) {
    redirect(accountRouteForStatus(context.status));
  }

  return context;
}

/**
 * A context that also has the caller's own employee record.
 *
 * For the pages that can only mean something against a workforce record: own
 * attendance, own tasks, own goals, own performance. Those pages have nothing to
 * render without a record, and rendering them with `null` in place of an employee
 * produces confident-looking screens about nobody.
 *
 * **Not** the profile page, which reads `user_profiles` rather than `employees` and
 * stays on `requireAppContext`. Profile is a property of the account rather than of
 * employment, so an administrator who is not on the payroll has a perfectly real
 * profile — and sending them away from it would be the same mistake in miniature
 * as refusing the application wholesale.
 *
 * A caller without a record is sent to the account screen, which explains the
 * situation and — for someone who can administer the roster — offers the way to fix
 * it. That destination is a different route, so the redirect terminates: this guard
 * is called from pages inside the protected layout, and `/account` is not one of
 * them.
 */
export async function requireEmployee(): Promise<ReadyContext> {
  const context = await requireAppContext();

  if (!("employee" in context)) {
    redirect(accountRouteForStatus(context.status));
  }

  return context;
}

/**
 * Enforce one permission, server-side.
 *
 * The second, independent check behind every interface control. A hidden button
 * is not a control: the caller can post to the action regardless, so each action
 * re-verifies here. Because this runs on the server, the request carries the
 * user's real session and the RLS policies apply to anything the action then
 * reads or writes.
 *
 * Returns the workspace context rather than a ready one. Capability and
 * employment are independent questions, and an administrator with no employee
 * record of their own is exactly the person who most needs `members.manage` and
 * `employees.create` — refusing them because of a missing row would leave the
 * roster unmaintainable.
 *
 * Fails closed. An unknown or absent context is denied rather than allowed.
 */
export async function requirePermission(permission: Permission): Promise<WorkspaceContext> {
  const context = await requireAppContext();

  if (!hasPermission(context.permissions, permission)) {
    redirect(ACCESS_DENIED_ROUTE);
  }

  return context;
}

/** Enforce several permissions at once, all of which must be held. */
export async function requireAllPermissions(
  required: readonly Permission[],
): Promise<WorkspaceContext> {
  const context = await requireAppContext();

  if (!hasAllPermissions(context.permissions, required)) {
    redirect(ACCESS_DENIED_ROUTE);
  }

  return context;
}

/** Enforce several permissions at once, at least one of which must be held. */
export async function requireAnyPermission(
  required: readonly Permission[],
): Promise<WorkspaceContext> {
  const context = await requireAppContext();

  if (!hasAnyPermission(context.permissions, required)) {
    redirect(ACCESS_DENIED_ROUTE);
  }

  return context;
}

/**
 * Enforce one of a set of roles, server-side.
 *
 * Provided because some checks are genuinely about identity rather than capability
 * — confirming a reviewer, or deciding which dashboard a user lands on. Prefer
 * `requirePermission` for capability decisions: it survives a change to the role
 * matrix without needing to be updated in step.
 */
export async function requireRole(allowed: readonly AppRole[]): Promise<WorkspaceContext> {
  const context = await requireAppContext();

  if (!allowed.includes(context.role)) {
    redirect(ACCESS_DENIED_ROUTE);
  }

  return context;
}
