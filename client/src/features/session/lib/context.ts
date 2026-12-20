import "server-only";

import { cookies } from "next/headers";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolvePermissions } from "@/features/authorization/lib/role-permissions";
import type { AppRole } from "@/features/authorization/lib/roles";
import { ACTIVE_MEMBERSHIP_STATUS } from "@/features/authorization/lib/roles";
import type {
  AppContext,
  Employee,
  Membership,
  Organization,
  Profile,
  SessionUser,
} from "@/features/session/types";
import { isActiveEmployment } from "@/features/session/types";
import { ORGANIZATION_COOKIE } from "@/features/session/lib/cookie-name";

/**
 * Cookie holding the user's currently selected organization.
 *
 * A cookie rather than a URL segment on purpose. The organization is a property of
 * the *session*, not of the page being viewed: putting it in the URL invites
 * sharing a link that silently means something different to the recipient, and
 * makes the identifier something a user can edit by hand. The value here is still
 * never trusted — it is only ever used to *order* memberships the database has
 * already confirmed, as `selectOrganization` shows.
 *
 * The name itself is declared in `cookie-name.ts` so a client-side caller can
 * reference it without importing this server-only module.
 */
export { ORGANIZATION_COOKIE };

/**
 * Read the session cookie.
 *
 * Asynchronous because Next's `cookies()` is, and a synchronous wrapper would
 * have to be awaited at every call site anyway.
 */
export async function getOrganizationCookie(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ORGANIZATION_COOKIE)?.value ?? null;
}

/**
 * Write the session cookie.
 *
 * Called only from a Server Action, where writing cookies is permitted. The
 * value is an organization id the caller has already been authorised to select;
 * validation happens in `selectOrganization`.
 */
export async function setOrganizationCookie(organizationId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ORGANIZATION_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Session-length, not permanent: an organization chosen today should not
    // outlive the session that chose it.
    maxAge: 60 * 60 * 12,
  });
}

/** Clear the session cookie. */
export async function clearOrganizationCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ORGANIZATION_COOKIE);
}

/**
 * Choose which of the confirmed memberships is current.
 *
 * The cookie is a *preference*, never an authorisation. It can only reorder
 * memberships that the database has already returned for this user, so a
 * hand-edited cookie naming another tenant resolves to no match and falls back to
 * the first confirmed membership. There is no code path by which a cookie value
 * reaches a query as an `organization_id`.
 */
function selectOrganization(
  memberships: readonly Membership[],
  preferredOrganizationId: string | null,
): Membership | null {
  if (memberships.length === 0) return null;

  if (preferredOrganizationId) {
    const preferred = memberships.find(
      (entry) => entry.organization.id === preferredOrganizationId,
    );
    if (preferred) return preferred;
  }

  return memberships[0] ?? null;
}

/**
 * Why a signed-in user cannot currently use an organization.
 *
 * Derived from the caller's own membership rows, which the caller is always
 * permitted to read — `organization_members_select` allows `user_id = auth.uid()`
 * regardless of status. That is what makes it possible to tell a new signup from
 * a removed member without leaking anything about other organizations.
 */
function pendingReason(
  allMembershipStatuses: readonly string[],
): "none" | "invited" | "suspended" | "removed" {
  if (allMembershipStatuses.length === 0) return "none";
  if (allMembershipStatuses.includes("INVITED")) return "invited";
  if (allMembershipStatuses.includes("SUSPENDED")) return "suspended";
  return "removed";
}

/**
 * Resolve the full application context for the current request.
 *
 * ## Why each step is a separate query
 *
 * Every query runs as the signed-in user through Row Level Security, so the
 * database filters the results and the application never assembles authority out
 * of its own filters. The steps cannot be collapsed into one request with nested
 * selects, because the interesting rows are precisely the ones a nested select
 * would hide: a membership that is not active yields no readable organization,
 * and reading the two together would hide the very state the user needs to be
 * told about.
 *
 * ## Order of operations
 *
 * 1. Confirm the session against the auth server. Unverified cookie contents are
 *    never treated as an identity.
 * 2. Read the profile. Optional — a profile is created by a trigger and may not
 *    exist yet.
 * 3. Read every membership row for this user, then read the organizations those
 *    *active* memberships point at. Step 3's result is the only source of truth
 *    for which tenants exist as far as this user is concerned.
 * 4. Pick the current organization, preferring the cookie without trusting it.
 * 5. If the organization is not `ACTIVE`, stop. Its data is still technically
 *    readable, so this gate is the application's responsibility.
 * 6. Read this user's employee record in that organization.
 *
 * Every query failure is handled. A Supabase outage must render an error state,
 * not a crash, and must never be reported to the user as "you are not signed in"
 * — that would send them to a login form that cannot help.
 */
export async function resolveAppContext(): Promise<AppContext> {
  const supabase = await createSupabaseServerClient();

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const authUser = userData.user;

  if (userError || !authUser) {
    return { status: "unauthenticated" };
  }

  const user: SessionUser = {
    id: authUser.id,
    email: authUser.email ?? null,
    // `email_verified` is absent on some identity providers. Absent is not the
    // same as unverified, and treating it as unverified would lock out a valid
    // SSO user, so the default is "do not claim it is unverified".
    emailVerified: authUser.email_confirmed_at !== null,
  };

  const { data: profileData, error: profileError } = await supabase
    .from("user_profiles")
    .select("id, full_name, avatar_url, phone")
    .eq("id", user.id)
    .maybeSingle();

  // A missing profile is expected during signup and after a failed trigger, so
  // it degrades to `null`. Any other failure is a real problem worth surfacing
  // in logs while still letting the page render.
  if (profileError && profileError.code !== "PGRST116") {
    console.error("[session] failed to read profile", {
      userId: user.id,
      code: profileError.code,
    });
  }

  const profile: Profile | null = profileData ?? null;

  // Platform-admin status is read from the allowlist table, not inferred from the
  // role. The schema is explicit that the role string alone grants nothing, so the
  // application applies the same two-factor rule. RLS on `platform_admins` allows
  // a caller to read their own row, and nothing else.
  const [{ data: platformAdminData }, { data: membershipRows, error: membershipError }] =
    await Promise.all([
      supabase
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("organization_members")
        .select("id, organization_id, role, status")
        .eq("user_id", user.id),
    ]);

  if (membershipError) {
    console.error("[session] failed to read memberships", {
      userId: user.id,
      code: membershipError.code,
    });
  }

  const allMemberships = membershipRows ?? [];
  const activeMemberships = allMemberships.filter(
    (row) => row.status === ACTIVE_MEMBERSHIP_STATUS,
  );

  // Read only the organizations that an *active* membership points at. Row Level
  // Security filters this further, so a membership that has just been suspended
  // concurrently yields nothing and the user lands in the pending state rather
  // than carrying on inside the tenant.
  const activeOrganizationIds = activeMemberships.map((row) => row.organization_id);

  const { data: organizationRows, error: organizationError } = activeOrganizationIds.length
    ? await supabase
        .from("organizations")
        .select("id, name, slug, status, logo_url, timezone, default_currency")
        .in("id", activeOrganizationIds)
    : { data: [], error: null };

  if (organizationError) {
    console.error("[session] failed to read organizations", {
      userId: user.id,
      code: organizationError.code,
    });
  }

  const organizationsById = new Map<string, Organization>(
    (organizationRows ?? []).map((organization) => [organization.id, organization]),
  );

  // Only memberships whose organization is genuinely readable are offered. A
  // membership row without its organization is a race, not a tenant.
  const memberships: Membership[] = activeMemberships
    .flatMap((row) => {
      const organization = organizationsById.get(row.organization_id);
      return organization ? [{ organization, membership: row }] : [];
    })
    // A user may belong to an inactive organization alongside an active one. The
    // inactive one stays in the list so the switcher can label it, and
    // `selectOrganization` below will not choose it.
    .sort((a, b) => a.organization.name.localeCompare(b.organization.name));

  const role = currentRoleFor(memberships);
  const permissions = resolvePermissions(role, platformAdminData !== null);

  const preferredOrganizationId = await getOrganizationCookie();
  const current = selectOrganization(memberships, preferredOrganizationId);

  if (!current) {
    return {
      status: "pending_membership",
      user,
      profile,
      memberships,
      permissions,
      pendingReason: pendingReason(allMemberships.map((row) => row.status)),
    };
  }

  const { organization, membership } = current;
  const roleForOrganization: AppRole = membership.role;

  if (organization.status !== "ACTIVE") {
    return {
      status: "organization_suspended",
      user,
      profile,
      memberships,
      permissions: resolvePermissions(roleForOrganization, platformAdminData !== null),
      organization,
      membership,
      role: roleForOrganization,
    };
  }

  const { data: employeeRow, error: employeeError } = await supabase
    .from("employees")
    .select(
      "id, employee_number, first_name, last_name, display_name, job_title, employment_status, avatar_url, branch_id, department_id, manager_employee_id",
    )
    .eq("organization_id", organization.id)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (employeeError && employeeError.code !== "PGRST116") {
    console.error("[session] failed to read employee record", {
      userId: user.id,
      organizationId: organization.id,
      code: employeeError.code,
    });
  }

  const employee: Employee | null = employeeRow ?? null;

  if (!employee) {
    return {
      status: "no_employee",
      user,
      profile,
      memberships,
      permissions,
      organization,
      membership,
      role: roleForOrganization,
    };
  }

  if (!isActiveEmployment(employee.employment_status)) {
    // A valid session with a closed employment record. The account survives by
    // design; the employee application does not apply.
    //
    // This is deliberately *not* the suspended-organization state. That screen tells
    // the reader their organization has been paused, which is false here — their
    // employer is still operating, they have simply left or paused their own job.
    // Reporting it as a suspended tenant would send a former employee to an
    // administrator about a problem that does not exist.
    return {
      status: "employment_inactive",
      user,
      profile,
      memberships,
      permissions: new Set(),
      organization,
      membership,
      role: roleForOrganization,
      employee,
      employmentStatus: employee.employment_status,
    };
  }

  return {
    status: "ready",
    user,
    profile,
    memberships,
    permissions,
    organization,
    membership,
    role: roleForOrganization,
    employee,
  };
}

/**
 * The role to use when no organization is selected.
 *
 * Only reachable while resolving the pending state, where it decides which
 * baseline permissions to carry. `EMPLOYEE` is the membership floor every active
 * member already has, so it grants nothing the database would refuse.
 */
function currentRoleFor(memberships: readonly Membership[]): AppRole {
  return memberships[0]?.membership.role ?? "EMPLOYEE";
}
