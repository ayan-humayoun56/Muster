import type { EnumValue } from "@/types/database";

/**
 * Reporting-line rules.
 *
 * These are pure functions over already-fetched data, deliberately separate from
 * the Server Actions that do the fetching. A management cycle is a property of a
 * graph, it has nothing to do with Supabase, and the only way to be confident it
 * is caught is to test it directly rather than through a database round trip.
 *
 * ## What the database already guarantees, and what it does not
 *
 * The schema enforces two of the three rules, and both are constraints rather than
 * triggers:
 *
 *   - `employees_no_self_management`: `manager_employee_id is null or
 *     manager_employee_id <> id`
 *   - `employees_manager_fkey`: a composite foreign key, so a manager must be in
 *     the same organization as the employee they manage
 *
 * Neither is enough on its own, and one rule has no database enforcement at all:
 *
 *   - **Cycles are not prevented.** `A manages B` and `B manages A` both satisfy
 *     the check constraint and the foreign key. The database accepts a cycle; it
 *     is `private.is_in_reporting_tree` that stops recursing when one exists, by
 *     carrying a visited set and a depth cap. Without an application check, a
 *     cycle would be *writable* and only *detectable at read time* — which means
 *     the affected subtree silently disappears from every manager-scoped query.
 */

/** The shape needed to walk a reporting line. */
export type ReportingLink = {
  id: string;
  managerEmployeeId: string | null;
};

/**
 * Whether making `employeeId`'s manager `managerEmployeeId` would create a cycle.
 *
 * Walks *up* from the proposed manager, because that is the only direction that
 * can reach the employee being edited. The depth cap is a backstop, not the
 * primary defence: a cycle already in the data would otherwise loop forever, and
 * the walk has to terminate on malformed input as well as on a well-formed cycle.
 *
 * The employee is excluded from the walk's first step. If the proposed manager
 * *is* the employee, that is a self-management cycle of length one, which the
 * database check constraint also rejects — reported here so the caller gets a
 * field-level message rather than a constraint violation.
 */
export function wouldCreateManagementCycle(
  employeeId: string,
  managerEmployeeId: string | null,
  links: readonly ReportingLink[],
): boolean {
  if (managerEmployeeId === null) return false;
  if (managerEmployeeId === employeeId) return true;

  const byId = new Map(links.map((link) => [link.id, link]));
  const MAX_DEPTH = 64;

  let current: string | null = managerEmployeeId;
  for (let depth = 0; depth < MAX_DEPTH; depth += 1) {
    if (current === null) return false; // Reached the top of a finite line.

    const node = byId.get(current);
    if (!node) return false; // Not a row this caller can see.

    // The walk is looking for the employee being edited somewhere above the proposed
    // manager. Finding them there means the new edge would close a loop.
    if (node.managerEmployeeId === employeeId) return true;

    current = node.managerEmployeeId;
  }

  // The walk hit the cap. The data already contains a cycle, so the proposed
  // assignment cannot be proven safe and must not be written.
  return true;
}

/**
 * The first reason an assignment is invalid, or `null` when it is acceptable.
 *
 * Returning a reason rather than a boolean is what lets the action attach the
 * message to the field the user has to change, instead of reporting a form-level
 * error against a select they already moved.
 */
export type AssignmentProblem =
  | "self"
  | "unknown_manager"
  | "archived_manager"
  | "inactive_manager"
  | "cycle"
  | "cross_organization";

export function managerAssignmentProblem(input: {
  /** The employee being saved. Null when creating. */
  employeeId: string | null;
  managerEmployeeId: string | null;
  /** Managers in this organization, with the fields the rules depend on. */
  candidates: readonly ManagerCandidate[];
  /** Every employee's reporting link in this organization, for the cycle walk. */
  links: readonly ReportingLink[];
  /**
   * The organization being written to.
   *
   * A candidate from another organization is rejected on this comparison. The
   * composite foreign key would refuse the write anyway; checking here means the
   * user is told *which* value is wrong instead of receiving a constraint name.
   */
  organizationId: string;
}): AssignmentProblem | null {
  const { employeeId, managerEmployeeId, candidates, links, organizationId } = input;

  if (managerEmployeeId === null) return null;

  if (employeeId !== null && managerEmployeeId === employeeId) return "self";

  const manager = candidates.find((candidate) => candidate.id === managerEmployeeId);
  if (!manager) return "unknown_manager";

  if (manager.organizationId !== organizationId) return "cross_organization";

  if (manager.archived) return "archived_manager";

  // A manager who is on leave or suspended may still hold a reporting line, so
  // that case is not rejected here — it is surfaced in the picker instead. An
  // archived record is different: it is no longer a person in the structure, and
  // a reporting line pointing at one misrepresents the org chart.
  if (manager.employmentStatus === "TERMINATED") return "inactive_manager";

  // For a new employee there is no existing cycle to walk into, and using the
  // manager's own id as the "employee" is exactly right: it asks whether the
  // manager already sits beneath themselves.
  return wouldCreateManagementCycle(employeeId ?? managerEmployeeId, managerEmployeeId, links)
    ? "cycle"
    : null;
}

/** The fields the assignment rules read from a manager candidate. */
export type ManagerCandidate = {
  id: string;
  organizationId: string;
  archived: boolean;
  employmentStatus: EnumValue<"employee_status"> | null;
};

/** User-facing wording for each problem, kept beside the rules that produce it. */
export const ASSIGNMENT_PROBLEM_MESSAGES: Record<AssignmentProblem, string> = {
  self: "An employee cannot be their own manager.",
  unknown_manager: "That manager is not in this organization.",
  archived_manager: "That manager's record has been archived.",
  inactive_manager: "That manager is not currently active.",
  cycle: "That assignment would create a reporting line that loops back on itself.",
  cross_organization: "A manager must belong to the same organization.",
};

/**
 * Flatten a `ZodError`'s issues into a `field -> message` map for form display.
 *
 * Zod types an issue's path as `PropertyKey[]`, which includes `symbol`. A path
 * segment that is a symbol cannot come from an object key or an array index, so it
 * is filtered out rather than coerced — the alternative is a `String(symbol)`
 * producing a field name like `Symbol(foo)` and, in the worst case, throwing instead
 * of showing a message.
 *
 * First issue wins for a given field. A field with two problems shows the one the
 * user is most likely to fix, rather than whichever the schema happened to evaluate
 * last — and evaluation order in a `superRefine` is not a stable thing to depend on.
 */
export function fieldErrorsFrom(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const issue of issues) {
    const key = issue.path
      .filter((segment): segment is string | number => typeof segment === "string" || typeof segment === "number")
      .join(".");

    // A root-level issue has an empty path. It is not tied to a field, so it is kept
    // out of the map and surfaces through the form-level `message` instead — the
    // action's failure branch always carries one.
    if (key === "") continue;

    if (!(key in errors)) errors[key] = issue.message;
  }

  return errors;
}
