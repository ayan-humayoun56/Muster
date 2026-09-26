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
import type { AppContext, ReadyContext } from "@/features/session/types";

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
 * Anything short of `ready` is redirected to the account screen for its status —
 * `pending_membership`, `organization_suspended` or `no_employee`. Those routes live
 * outside the protected layout, so the redirect leaves the guarded area entirely and
 * cannot come back through here. Redirecting to the dashboard instead would loop:
 * the dashboard is itself a page inside the layout that has to redirect, and neither
 * render would ever complete.
 *
 * Failing closed, in the sense that matters: a status this function does not
 * recognise is treated as not-ready rather than as usable.
 */
export async function requireAppContext(): Promise<ReadyContext> {
  const context = await requireUser();

  if (context.status !== "ready") {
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
 * Fails closed. An unknown or absent context is denied rather than allowed.
 */
export async function requirePermission(permission: Permission): Promise<ReadyContext> {
  const context = await requireAppContext();

  if (!hasPermission(context.permissions, permission)) {
    redirect(ACCESS_DENIED_ROUTE);
  }

  return context;
}

/** Enforce several permissions at once, all of which must be held. */
export async function requireAllPermissions(
  required: readonly Permission[],
): Promise<ReadyContext> {
  const context = await requireAppContext();

  if (!hasAllPermissions(context.permissions, required)) {
    redirect(ACCESS_DENIED_ROUTE);
  }

  return context;
}

/** Enforce several permissions at once, at least one of which must be held. */
export async function requireAnyPermission(
  required: readonly Permission[],
): Promise<ReadyContext> {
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
export async function requireRole(allowed: readonly AppRole[]): Promise<ReadyContext> {
  const context = await requireAppContext();

  if (!allowed.includes(context.role)) {
    redirect(ACCESS_DENIED_ROUTE);
  }

  return context;
}
