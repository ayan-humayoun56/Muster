import type { AppRole } from "@/features/authorization/lib/roles";
import type { Permission } from "@/features/authorization/lib/permissions";
import type {
  EnumValue,
  TableRow,
} from "@/types/database";

/**
 * The resolved application context.
 *
 * A discriminated union rather than an object full of nullable fields. A partial
 * context — a user with no organization, or no employee record — is a real state
 * that the product must handle, and modelling it as a union makes it impossible
 * for a component to read `organization.name` without first proving a membership
 * exists. TypeScript then rejects the access instead of letting it render
 * "undefined" in the interface.
 */
export type AppContext =
  | UnauthenticatedContext
  | PendingMembershipContext
  | SuspendedOrganizationContext
  | InactiveEmploymentContext
  | MissingEmployeeContext
  | ReadyContext;

/**
 * A context that has reached the working application.
 *
 * ## Why a missing employee record is one of these
 *
 * Access in Muster is granted by a *membership*, not by an employee row. A first
 * organization administrator, an owner who is not on the payroll, and a platform
 * administrator operating across tenants all hold memberships and no employee
 * record — and every one of them must be able to do their job.
 *
 * Treating "no employee record" as a failed authentication locks out exactly the
 * people who set the organization up. Worse, the obvious recovery is a dead end:
 * the account screen explains the missing record and links to the employee roster,
 * while the protected layout redirects that same state back to the account screen,
 * so the roster is unreachable and the explanation's remedy is the one link that
 * cannot be followed.
 *
 * `requireEmployee` below is the other half. Pages that are *about* the caller's own
 * workforce record — attendance, tasks, goals, performance — need an employee row and
 * ask for one explicitly. Splitting the guard in two is what lets the administrator
 * reach the roster to create their own record, and still keeps a page from rendering
 * a person's own data when no record exists.
 */
export type WorkspaceContext = ReadyContext | MissingEmployeeContext;

/** No valid session. The only state in which the login screen is appropriate. */
export type UnauthenticatedContext = {
  status: "unauthenticated";
};

/** The fields every signed-in state shares, so the shell can always render. */
export type AuthenticatedBase = {
  user: SessionUser;
  profile: Profile | null;
  /**
   * Every organization the user is an *active* member of.
   *
   * Only ever contains memberships the database considers active: reading an
   * organization is gated on `private.is_org_member`, so a suspended or removed
   * membership cannot appear here even if the cookie asks for it.
   */
  memberships: Membership[];
  permissions: ReadonlySet<Permission>;
};

/**
 * Authenticated, but not currently entitled to use any organization.
 *
 * Covers both "was never added to one" and "invited but has not accepted" — from
 * the application's point of view these are the same dead end, and the copy
 * differs only in tone. `pendingReason` carries the distinction so the screen can
 * be accurate without branching on membership status itself.
 */
export type PendingMembershipContext = AuthenticatedBase & {
  status: "pending_membership";
  pendingReason: "none" | "invited" | "suspended" | "removed";
};

/**
 * The user's membership is active but the organization is not `ACTIVE`.
 *
 * A suspended tenant's data is still readable — the membership predicate does not
 * look at organization status — so this check is the application's job. The
 * database deliberately leaves lifecycle transitions like suspension to the
 * server, which is the layer that can also notify the user and stop scheduled
 * work.
 */
export type SuspendedOrganizationContext = AuthenticatedBase & {
  status: "organization_suspended";
  organization: Organization;
  membership: MembershipRecord;
  role: AppRole;
};

/**
 * Authenticated, still an active member, but their own employment has ended.
 *
 * ## Why this is not the suspended-organization state
 *
 * A `TERMINATED`, `INACTIVE` or `SUSPENDED` employment record means the person left
 * or paused their own job. Their organization is unaffected and still operating, and
 * telling them the opposite is both false and alarming — it implies their employer has
 * been shut down or suspended, and invites them to contact someone about a problem
 * that does not exist. The two states look similar from the outside and mean opposite
 * things, so they are told apart here rather than collapsed onto one screen.
 *
 * The record is deliberately retained rather than removed. Attendance, tasks and
 * performance history still belong to the organization and still have to be
 * reportable after the person leaves, so the identity is kept and only access to the
 * workforce application is withdrawn.
 *
 * The employee record is included so the screen can name the person it is about.
 * A terminated employee is not a member of a suspended tenant, and the copy for that
 * case would be wrong in nearly every line.
 */
export type InactiveEmploymentContext = AuthenticatedBase & {
  status: "employment_inactive";
  organization: Organization;
  membership: MembershipRecord;
  role: AppRole;
  employee: Employee;
  employmentStatus: EmployeeStatus;
};

/**
 * Authenticated and a member, but with no employee record.
 *
 * A legitimate state, not an error: an owner or administrator who is not on the
 * payroll, or an HR record created before the person ever signed in. Such a user
 * can still administer the organization, so the shell renders with administration
 * navigation and a banner rather than refusing to load.
 *
 * The membership is what grants access in this system. The employee row is a
 * workforce record *inside* the tenant, and its absence says nothing about whether
 * this person may use the product.
 */
export type MissingEmployeeContext = AuthenticatedBase & {
  status: "no_employee";
  organization: Organization;
  membership: MembershipRecord;
  role: AppRole;
};

/** The normal case: a member of an active organization with an employee record. */
export type ReadyContext = AuthenticatedBase & {
  status: "ready";
  organization: Organization;
  membership: MembershipRecord;
  role: AppRole;
  employee: Employee;
};

/**
 * Whether a resolved context may render the application.
 *
 * The single place that decides it, so the protected layout, `requireAppContext` and
 * anything added later cannot disagree. Duplicating the status list is how a fifth
 * caller ends up redirecting a status the other four treat as usable, and the
 * symptom is a redirect loop rather than an error.
 */
export function isWorkspaceContext(context: AppContext): context is WorkspaceContext {
  return context.status === "ready" || context.status === "no_employee";
}

/** The signed-in identity. Deliberately excludes the access token. */
export type SessionUser = {
  id: string;
  email: string | null;
  emailVerified: boolean;
};

/** `public.user_profiles` — display data, not employment. */
export type Profile = Pick<
  TableRow<"user_profiles">,
  "id" | "full_name" | "avatar_url" | "phone"
>;

/**
 * The columns of `public.organization_members` this application actually uses.
 *
 * Narrower than the full row on purpose. `user_id` and the timestamps are not
 * needed to render a context, and selecting only what is used keeps the
 * authorization-relevant fields explicit — a reviewer can see at a glance that
 * the application reads `role` and `status` and nothing that would let it
 * influence them.
 */
export type MembershipRecord = Pick<
  TableRow<"organization_members">,
  "id" | "organization_id" | "role" | "status"
>;

/** A confirmed membership, with the organization joined in. */
export type Membership = {
  organization: Organization;
  membership: MembershipRecord;
};

/** `public.organizations`. */
export type Organization = Pick<
  TableRow<"organizations">,
  "id" | "name" | "slug" | "status" | "logo_url" | "timezone" | "default_currency"
>;

/** `public.employees` — the workforce record for this user in this organization. */
export type Employee = Pick<
  TableRow<"employees">,
  | "id"
  | "employee_number"
  | "first_name"
  | "last_name"
  | "display_name"
  | "job_title"
  | "employment_status"
  | "avatar_url"
  | "branch_id"
  | "department_id"
  | "manager_employee_id"
>;

/** `public.employee_status` values that permit normal employee application use. */
export type EmployeeStatus = EnumValue<"employee_status">;

/**
 * Every value of `public.employee_status`, as a runtime value.
 *
 * The generated types are erased at runtime, so the enum cannot be iterated directly
 * and a list has to exist. It is keyed and typed as `Record<EmployeeStatus, …>` rather
 * than written as an array on purpose: with an array, a status added to the schema
 * would be missing from this list and nothing would report it — the failure would
 * appear later, as a person who has been terminated being shown a working application.
 * Keyed by the generated union, the omission is a compile error instead.
 */
export const EMPLOYEE_STATUS_VALUES: Record<EmployeeStatus, EmployeeStatus> = {
  ACTIVE: "ACTIVE",
  ON_LEAVE: "ON_LEAVE",
  SUSPENDED: "SUSPENDED",
  INACTIVE: "INACTIVE",
  TERMINATED: "TERMINATED",
};

/**
 * Employment states in which the product withholds the employee-facing
 * application.
 *
 * A suspended or terminated employee still holds a valid session — the account
 * outlives the employment, by design, so history survives (see `BR-003`). What
 * changes is the *product* they are offered. Archival and termination are
 * therefore handled explicitly rather than by failing to load.
 *
 * Every status listed here needs its own explanation on the inactive-employment
 * screen, because the situations differ: someone on hold expects to return, and
 * someone who has left should not be left waiting.
 */
export const BLOCKED_EMPLOYEE_STATUSES: readonly EmployeeStatus[] = [
  "SUSPENDED",
  "INACTIVE",
  "TERMINATED",
];

/** Whether an employment status allows the employee application. */
export function isActiveEmployment(status: EmployeeStatus): boolean {
  return !BLOCKED_EMPLOYEE_STATUSES.includes(status);
}

/**
 * The name to greet a user by.
 *
 * Ordered by how authoritative the source is: the profile the user maintains
 * about themselves, then the HR record of their name, then the part of their
 * email before the `@`, then a neutral word. Never a placeholder like "User" that
 * could be mistaken for a real name, and never an empty string that would render
 * as "Good morning, .".
 */
export function resolveDisplayName(
  user: SessionUser,
  profile: Profile | null,
  employee: Employee | null,
): string {
  const profileName = profile?.full_name?.trim();
  if (profileName) return profileName;

  const employeeName = employee?.display_name?.trim();
  if (employeeName) return employeeName;

  const emailName = user.email?.split("@")[0]?.trim();
  if (emailName) return emailName;

  return "there";
}
