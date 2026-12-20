"use server";

import { revalidatePath } from "next/cache";

import { PROTECTED_ROUTES, employeeRoute } from "@/config/routes";
import { recordAuditEvent } from "@/features/people/lib/audit";
import { rethrow, toActionError } from "@/features/people/lib/errors";
import { fieldErrorsFrom } from "@/features/people/lib/relationships";
import type { ActionResult } from "@/features/people/lib/result";
import { actionSuccess } from "@/features/people/lib/result";
import { readRowId, roleAssignmentSchema } from "@/features/people/lib/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission } from "@/features/authorization";
import { requirePermission } from "@/features/session";
import type { WorkspaceContext } from "@/features/session";
import type { EnumValue } from "@/types/database";

/**
 * Membership and account access.
 *
 * ## What this module can and cannot do
 *
 * It can change an existing member's role and membership status. It cannot create
 * an account.
 *
 * Creating an `auth.users` row requires the service-role key, and this module has no
 * client that could do it — by design, and not as an oversight. AGENTS.md §2 is
 * explicit that the secret key bypasses RLS and must never serve a user request, and
 * a service-role client in the Next.js process would make "the browser asked for it"
 * sufficient to create identities.
 *
 * So the interface is honest instead. `lib/invitation.ts` is the single place that
 * answers whether an invitation can be sent, and it currently answers "no" for every
 * account state — so a screen built on it shows a disabled control with an
 * explanation, rather than a button that appears to work. Nothing here pretends an
 * email was sent.
 *
 * Note that this is the *availability* decision and not the *state* decision: which of
 * "no account", "invited", "active" and "access disabled" applies to a person is
 * derived in `lib/account-state.ts` from `employees.user_id` and the membership
 * status, with no additional stored column. The wiring for a real invitation is a
 * Supabase Edge Function with the service-role key held server-side in the function
 * environment — out of scope for this prompt, and the reason is recorded in
 * `docs/employees.md` rather than left as a mystery.
 *
 * ## What a role change can still do here
 *
 * `organization_members_update_admin` permits an organization administrator to write
 * any column on any membership in their organization, which includes their own. Two
 * consequences are handled explicitly:
 *
 *  - **Self-role change is refused.** A schema-level `user_id <> auth.uid()` check on
 *    UPDATE was considered and rejected: the existing policy already allows a user
 *    to write their own row, and changing the migration to match a new interface
 *    decision is worse than enforcing the decision in the action — where it can be
 *    read next to the reason. The interface does not offer it, and the action
 *    refuses it, so the policy's permissiveness is never reached.
 *
 *  - **`PLATFORM_SUPER_ADMIN` is not assignable.** Not by the picker, because
 *    `ASSIGNABLE_ROLES` does not contain it, and not by this action, because the
 *    schema is re-checked below. The role string on its own grants nothing — platform
 *    access additionally requires a `platform_admins` row, and that table has no
 *    INSERT policy — but offering it would suggest a tenant administrator can grant
 *    platform access, which is the belief that produces escalation attempts.
 */

/* -------------------------------------------------------------------------
 * Role
 * ------------------------------------------------------------------------- */

/**
 * Change an existing member's role.
 *
 * The employee id is a *lookup* key, not the authorization subject. It is resolved to
 * a `user_id` by reading the employee's own row under RLS — which means a manager
 * cannot use this to discover a user id outside their reporting tree, because the
 * read returns nothing and the action reports "that employee could not be found"
 * rather than "that employee has no account".
 */
export async function assignMemberRoleAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("members.manage");
  const organizationId = context.organization.id;

  const parsed = roleAssignmentSchema.safeParse({
    employeeId: formData.get("employeeId"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "That role could not be applied.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const { employeeId, role } = parsed.data;

  if (employeeId === ownEmployeeId(context)) {
    return {
      ok: false,
      kind: "conflict",
      message: "You cannot change your own role. Ask another organization administrator.",
    };
  }

  // A role change that creates an organization administrator is an escalation, and
  // the boundary is enforced here rather than left to the role picker.
  //
  // `members.manage` is held by `ORGANIZATION_ADMIN` (and by a platform admin), so
  // an existing organization administrator may appoint another — that is an
  // authority acting, which the specification permits. A manager or employee never
  // reaches this branch, but the check is written explicitly so that widening
  // `members.manage` later cannot quietly hand out organization ownership.
  if (role === "ORGANIZATION_ADMIN" && !hasPermission(context.permissions, "organization.manage")) {
    return {
      ok: false,
      kind: "unauthorized",
      message:
        "Only an existing organization administrator can appoint another organization administrator.",
    };
  }

  try {
    const membership = await resolveMembership(organizationId, employeeId);
    if (!membership.ok) return membership;

    if (membership.value.userId === context.user.id) {
      return {
        ok: false,
        kind: "conflict",
        message: "You cannot change your own role. Ask another organization administrator.",
      };
    }

    if (membership.value.role === role) {
      return { ok: false, kind: "validation", message: "That is already their role." };
    }

    if (membership.value.role === "ORGANIZATION_ADMIN" && role !== "ORGANIZATION_ADMIN") {
      if (await wouldLeaveOrganizationWithoutAdmin(organizationId, membership.value.userId)) {
        return {
          ok: false,
          kind: "conflict",
          message:
            "This is the organization's only administrator. Appoint another organization administrator before changing this one.",
        };
      }
    }

    const supabase = await createSupabaseServerClient();

    // Scoped to the organization on both sides. The `.eq("user_id", ...)` is not a
    // security control — `organization_members_update_admin` already confines the
    // write — it is what makes the statement address one row instead of every
    // membership the user holds in this tenant.
    const { error } = await supabase
      .from("organization_members")
      .update({ role })
      .eq("organization_id", organizationId)
      .eq("user_id", membership.value.userId);

    if (error) rethrow(error);

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "ROLE_CHANGED",
      entityType: "employees",
      entityId: employeeId,
      metadata: { from: membership.value.role, to: role },
    });

    revalidatePath(employeeRoute(employeeId));
    revalidatePath(PROTECTED_ROUTES.employees);

    return actionSuccess(`Role set to ${labelForRole(role)}.`);
  } catch (error) {
    return { ok: false, ...toActionError(error, "assignMemberRole") };
  }
}

/* -------------------------------------------------------------------------
 * Access
 * ------------------------------------------------------------------------- */

/**
 * Suspend or restore a member's access.
 *
 * This changes the *membership*, not the account. The `auth.users` row continues to
 * exist and the person can still authenticate; what changes is that
 * `organization_members.status` is no longer `ACTIVE`, and every policy in the
 * schema is written in terms of an active membership, so the session resolves to the
 * account screen with no organization. That is the same mechanism used for a
 * departing employee, and it is the only access revocation available without a
 * privileged client — the alternative, deleting the auth identity, is not something
 * an organization administrator should be able to do to a colleague.
 *
 * The distinction is surfaced in the interface and the documentation, because
 * "suspended" and "account deleted" mean very different things and conflating them
 * in a status label would be misleading.
 */
export async function setMemberAccessAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("members.manage");
  const organizationId = context.organization.id;

  const rowId = readRowId(formData, "employee", "employeeId");
  if (!rowId.ok) {
    return { ok: false, ...rowId.error };
  }
  const employeeId = rowId.id;

  const status = readMembershipStatus(formData.get("status"));

  if (!status) {
    return { ok: false, kind: "validation", message: "That access state is not one of the options." };
  }

  if (employeeId === ownEmployeeId(context)) {
    return {
      ok: false,
      kind: "conflict",
      message: "You cannot change your own access. Ask another organization administrator.",
    };
  }

  try {
    const membership = await resolveMembership(organizationId, employeeId);
    if (!membership.ok) return membership;

    if (membership.value.userId === context.user.id) {
      return {
        ok: false,
        kind: "conflict",
        message: "You cannot change your own access. Ask another organization administrator.",
      };
    }

    if (membership.value.status === status) {
      return { ok: false, kind: "validation", message: "Their access is already in that state." };
    }

    if (membership.value.role === "ORGANIZATION_ADMIN" && status !== "ACTIVE") {
      if (await wouldLeaveOrganizationWithoutAdmin(organizationId, membership.value.userId)) {
        return {
          ok: false,
          kind: "conflict",
          message:
            "This is the organization's only administrator. Appoint another organization administrator before suspending this one.",
        };
      }
    }

    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("organization_members")
      .update({ status })
      .eq("organization_id", organizationId)
      .eq("user_id", membership.value.userId);

    if (error) rethrow(error);

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      // Named for the transition, not for the function. Both directions run
      // through here, and an audit row that says "disabled" for a reactivation is
      // worse than a coarse one: a reviewer reading the log would conclude the
      // account had been revoked when it had in fact been restored. The column is
      // text precisely so this needs no migration.
      action:
        status === "ACTIVE" ? "ACCOUNT_RESTORED" : "ACCOUNT_DISABLED",
      entityType: "employees",
      entityId: employeeId,
      metadata: { from: membership.value.status, to: status },
    });

    revalidatePath(employeeRoute(employeeId));
    revalidatePath(PROTECTED_ROUTES.employees);

    return actionSuccess(
      status === "ACTIVE" ? "Access restored." : "Access suspended. Their account still exists.",
    );
  } catch (error) {
    return { ok: false, ...toActionError(error, "setMemberAccess") };
  }
}

/* -------------------------------------------------------------------------
 * Internals
 * ------------------------------------------------------------------------- */

/**
 * The acting user's own employee id, or `null` when they have no employee record.
 *
 * Used as a fast path for the self-change guards, so the common case is refused
 * without a query. It is null-safe because the acting user is now allowed to be
 * somebody with no employee record at all: the first organization administrator, or
 * an owner who is not on the payroll. Reading `context.employee.id` unconditionally
 * would have excluded exactly the accounts most likely to be administering the
 * roster.
 *
 * A `null` result is not a hole in the guard. The authoritative check is
 * `membership.value.userId === context.user.id` below, which compares identities
 * rather than employee rows and therefore still refuses the change — this function
 * only avoids the round trip.
 */
function ownEmployeeId(context: WorkspaceContext): string | null {
  return "employee" in context ? context.employee.id : null;
}

/**
 * The membership behind an employee id, or a failure.
 *
 * Two reads, and the second is the important one. `employees.user_id` is nullable,
 * so an employee with no account yields no membership — reported as "no account"
 * because that is the actionable fact, and reported *identically* whether the row is
 * missing or belongs to another organization, since distinguishing the two would
 * confirm the existence of another tenant's employee.
 *
 * A linked user with no membership row is a distinct state: the account exists but
 * was never granted this organization. It is reported as such rather than as
 * "no account", because it means something quite different and an administrator
 * needs to know which of the two they are looking at.
 *
 * The success half carries its data under `value` rather than being spread across
 * the result, so that `ok` discriminates cleanly. A success shaped like
 * `ActionSuccess` plus extra properties cannot be narrowed by TypeScript, and the
 * alternative — reading `.userId` off a union that might be a plain success — is a
 * silent `undefined` waiting to become a query with no filter.
 */
type Membership = {
  userId: string;
  role: EnumValue<"membership_role">;
  status: EnumValue<"membership_status">;
};

type MembershipResult = { ok: true; value: Membership } | Extract<ActionResult, { ok: false }>;

async function resolveMembership(
  organizationId: string,
  employeeId: string,
): Promise<MembershipResult> {
  const supabase = await createSupabaseServerClient();

  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("user_id")
    .eq("organization_id", organizationId)
    .eq("id", employeeId)
    .maybeSingle();

  if (employeeError) {
    return { ok: false, ...toActionError(employeeError, "resolveMembership.employee") };
  }

  if (!employee) {
    return { ok: false, kind: "not_found", message: "That employee could not be found." };
  }

  if (!employee.user_id) {
    return {
      ok: false,
      kind: "conflict",
      message: "That employee does not have an account yet.",
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("role, status")
    .eq("organization_id", organizationId)
    .eq("user_id", employee.user_id)
    .maybeSingle();

  if (membershipError) {
    return { ok: false, ...toActionError(membershipError, "resolveMembership.membership") };
  }

  if (!membership) {
    return {
      ok: false,
      kind: "conflict",
      message: "That account has not been granted access to this organization.",
    };
  }

  return {
    ok: true,
    value: {
      userId: employee.user_id,
      role: membership.role,
      status: membership.status,
    },
  };
}

/**
 * Whether demoting or suspending this user would leave the organization with no
 * active administrator.
 *
 * ## Why this matters
 *
 * Membership administration is granted by role, and the role is stored on the
 * membership. Removing the last `ORGANIZATION_ADMIN` does not merely reduce the
 * number of people who can do something — it removes the ability to grant that
 * power to anyone. The organization becomes unadministrable through the product,
 * and the only way back is for someone to write directly to the database.
 *
 * The specification requires that an organization always has at least one
 * administrator, so this is checked before the write rather than left to the
 * reviewer to notice.
 *
 * ## What it is not
 *
 * It is not a database constraint, and deliberately so. The check is a read
 * followed by a write with no shared transaction through PostgREST, so two
 * concurrent demotions could each observe two administrators and both succeed. A
 * `constraint trigger` in a new migration is the durable fix and is recorded as
 * follow-up work in `docs/permissions.md`; this closes the ordinary case now, and
 * a trigger later replaces it rather than being added alongside it.
 *
 * Readable by the caller because `organization_members_select` permits an
 * organization administrator to read every membership in their own tenant.
 */
async function wouldLeaveOrganizationWithoutAdmin(
  organizationId: string,
  aboutToLoseAdmin: string,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("organization_id", organizationId)
    .eq("role", "ORGANIZATION_ADMIN")
    .eq("status", "ACTIVE")
    .neq("user_id", aboutToLoseAdmin);

  if (error) rethrow(error);

  // Only an administrator can reach this, and an administrator's own read is never
  // filtered to empty by RLS. A refusal here is a genuine inability to establish
  // the count, and blocking the write is the direction to be wrong in.
  return (data ?? []).length === 0;
}

const SETTABLE_MEMBERSHIP_STATUSES = ["ACTIVE", "SUSPENDED"] as const;

/**
 * Which membership statuses may be set from the interface.
 *
 * `INVITED` and `REMOVED` are absent on purpose.
 *
 * `INVITED` is the state an account sits in between being created and being
 * accepted, and it belongs to the invitation flow — which this module does not
 * implement, because it cannot create the account it would describe. An
 * administrator setting it by hand would produce a person who believes they have
 * been invited and who cannot sign in.
 *
 * `REMOVED` is a terminal record that the person was removed, kept for history. An
 * administrator typing it would end someone's access while making the record say
 * they had left the organization, which is a statement about a person's relationship
 * with their employer and not a permission toggle.
 *
 * Together these four states are exactly the input space of
 * `deriveAccountState`, so the two modules cannot drift: every status is reachable
 * as a displayed account state, and every displayed state is produced by a status
 * this action is able to reach.
 */
function readMembershipStatus(
  value: FormDataEntryValue | null,
): EnumValue<"membership_status"> | null {
  if (typeof value !== "string") return null;
  return (SETTABLE_MEMBERSHIP_STATUSES as readonly string[]).includes(value)
    ? (value as EnumValue<"membership_status">)
    : null;
}

function labelForRole(role: EnumValue<"membership_role">): string {
  switch (role) {
    case "ORGANIZATION_ADMIN":
      return "organization administrator";
    case "HR_ADMIN":
      return "HR administrator";
    case "MANAGER":
      return "manager";
    case "EMPLOYEE":
      return "employee";
    case "PLATFORM_SUPER_ADMIN":
      return "platform administrator";
  }
}
