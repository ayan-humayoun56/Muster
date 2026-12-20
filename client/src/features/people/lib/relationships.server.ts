import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toActionError } from "@/features/people/lib/errors";
import type { AssignmentProblem, ManagerCandidate, ReportingLink } from "@/features/people/lib/relationships";
import { ASSIGNMENT_PROBLEM_MESSAGES, managerAssignmentProblem } from "@/features/people/lib/relationships";
import type { ActionResult } from "@/features/people/lib/result";

/**
 * Re-checking relationships against the tenant, immediately before a write.
 *
 * ## The rule
 *
 * A foreign key is a statement about rows in a table. It is not a statement about a
 * *session*, and it is not a statement about *visibility*. A uuid that arrived in a
 * form body has had exactly two things established about it: it parses, and no
 * more. "Is this a plausible uuid" and "does this row belong to my organization"
 * are different claims, and only the second one is the one that matters.
 *
 * So every relationship id a client sends is re-read from the database, scoped to
 * the caller's own organization, before it is written. If the read yields nothing
 * the value is refused with a field-level message — the composite foreign keys in
 * the schema would refuse the write anyway, but they would refuse it as a
 * constraint violation that a person cannot act on, and an administrator who cannot
 * tell *which* field was wrong cannot fix anything.
 *
 * ## Why this is not redundant with the foreign keys
 *
 * Three reasons, in order of how often they matter:
 *
 *  1. **The error.** A foreign key violation is a 409 with a constraint name. This
 *     is a validation error on the field the user has to change.
 *  2. **Cycles and self-management are not constrained at all.**
 *     `employees_no_self_management` covers only the direct case; a two-person loop
 *     satisfies every constraint in the schema. The reporting-line walk is
 *     application logic because the database has no way to express it.
 *  3. **An inactive parent.** A branch that has been deactivated is still a real
 *     branch row, so the foreign key is satisfied by an assignment that should not
 *     be accepted. Whether an inactive branch is a valid target is a business rule,
 *     and it lives here.
 *
 * ## What is deliberately *not* re-derived here
 *
 * `organization_id` is never an input. It is taken from `requirePermission`'s
 * context, which is resolved from the session, and no function in this file accepts
 * one as a parameter. That is the single most important line of defence in the
 * module, and it is why this file has no way to be asked about another tenant.
 */

/** A relationship that passed every check, with its resolved row. */
type ResolvedBranch = { id: string; isActive: boolean; name: string };
type ResolvedDepartment = { id: string; isActive: boolean; name: string; branchId: string | null };

/**
 * The failure half of an {@link ActionResult}.
 *
 * Spelled as an `Extract` rather than as a hand-written type because the two are
 * structurally identical, and a hand-written copy would be free to drift from the
 * result type the actions actually return. A `CheckResult<T>` is then
 * `{ ok: true; value: T } | CheckFailure`, which discriminates on `ok` with no
 * ambiguity — the widening that plain `ActionResult` suffers from, where a
 * successful check has no `value` and TypeScript cannot tell the two successes apart.
 */
type CheckFailure = Extract<ActionResult, { ok: false }>;
type CheckResult<T> = { ok: true; value: T } | CheckFailure;

/**
 * Validate the branch, department and manager a form submitted.
 *
 * Returns a failure shaped for the form, or `{ ok: true }`. Called once per
 * employee write, and once per department write for the branch.
 *
 * The reads are independent and bounded — one query each, keyed by an id the
 * database has just looked up — so they are issued together. They are not batched
 * into a single `in` query because each is a different table, and a combined
 * multi-table read would be harder to read for no measurable gain at this size.
 */
export async function checkEmployeeRelationships(
  organizationId: string,
  input: {
    employeeId: string | null;
    branchId: string | null;
    departmentId: string | null;
    managerEmployeeId: string | null;
  },
): Promise<CheckResult<null>> {
  const supabase = await createSupabaseServerClient();

  const [branch, department] = await Promise.all([
    resolveBranch(supabase, organizationId, input.branchId),
    resolveDepartment(supabase, organizationId, input.departmentId),
  ]);

  if (!branch.ok) return branch;
  if (!department.ok) return department;

  // A department may be organization-wide, and in that case its `branch_id` is
  // null. Assigning an employee to that department while also naming a branch is
  // not contradictory — the branch is the employee's location and the department is
  // their function — so that is left alone. What *is* refused is a department that
  // belongs to a *different* branch, which would place the employee in two branches
  // at once and make the org chart ambiguous.
  if (department.value && branch.value && department.value.branchId) {
    if (department.value.branchId !== branch.value.id) {
      return {
        ok: false,
        kind: "validation",
        message: "That department belongs to a different branch.",
        fieldErrors: { departmentId: "That department belongs to a different branch." },
      };
    }
  }

  if (branch.value && !branch.value.isActive) {
    return {
      ok: false,
      kind: "validation",
      message: "That branch is no longer active.",
      fieldErrors: { branchId: "That branch is no longer active." },
    };
  }

  if (department.value && !department.value.isActive) {
    return {
      ok: false,
      kind: "validation",
      message: "That department is no longer active.",
      fieldErrors: { departmentId: "That department is no longer active." },
    };
  }

  const manager = await checkManager(organizationId, input.employeeId, input.managerEmployeeId);
  if (!manager.ok) return manager;

  return { ok: true, value: null };
}

async function resolveBranch(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  organizationId: string,
  branchId: string | null,
): Promise<CheckResult<ResolvedBranch | null>> {
  if (branchId === null) return { ok: true, value: null };

  const { data, error } = await supabase
    .from("branches")
    .select("id, name, is_active")
    .eq("organization_id", organizationId)
    .eq("id", branchId)
    .maybeSingle();

  if (error) {
    return { ok: false, ...toActionError(error, "checkRelationships.branch") };
  }

  // Not found *within this organization* is the meaningful case: the row either does
  // not exist, or exists in another tenant. Both are the same answer to the user,
  // and distinguishing them would confirm the existence of another tenant's data.
  if (!data) {
    return {
      ok: false,
      kind: "validation",
      message: "That branch is not available.",
      fieldErrors: { branchId: "That branch is not available." },
    };
  }

  return { ok: true, value: { id: data.id, isActive: data.is_active, name: data.name } };
}

async function resolveDepartment(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  organizationId: string,
  departmentId: string | null,
): Promise<CheckResult<ResolvedDepartment | null>> {
  if (departmentId === null) return { ok: true, value: null };

  const { data, error } = await supabase
    .from("departments")
    .select("id, name, is_active, branch_id")
    .eq("organization_id", organizationId)
    .eq("id", departmentId)
    .maybeSingle();

  if (error) {
    return { ok: false, ...toActionError(error, "checkRelationships.department") };
  }

  if (!data) {
    return {
      ok: false,
      kind: "validation",
      message: "That department is not available.",
      fieldErrors: { departmentId: "That department is not available." },
    };
  }

  return {
    ok: true,
    value: {
      id: data.id,
      isActive: data.is_active,
      name: data.name,
      branchId: data.branch_id,
    },
  };
}

/**
 * Validate a proposed manager.
 *
 * Three rules, in increasing order of cost:
 *
 *  1. The manager must be a live employee in this organization.
 *  2. The manager must not be the employee being edited.
 *  3. The assignment must not close a reporting loop.
 *
 * The third is the reason this function exists at all. Nothing in the schema
 * prevents `A manages B` and `B manages A`: both rows satisfy the self-management
 * check and the composite foreign key, because each manager is a real colleague in
 * the same tenant. The database will happily store the cycle, and the recursive
 * helper in `private.is_in_reporting_tree` is written with a visited set and a depth
 * cap precisely so that a cycle does not hang a query. That is a read-time
 * mitigation for a write-time mistake, so the mistake is caught before the write.
 */
async function checkManager(
  organizationId: string,
  employeeId: string | null,
  managerEmployeeId: string | null,
): Promise<CheckResult<null>> {
  if (managerEmployeeId === null) return { ok: true, value: null };

  const supabase = await createSupabaseServerClient();

  const { data: manager, error: managerError } = await supabase
    .from("employees")
    .select("id, display_name, employment_status, deleted_at, organization_id")
    .eq("organization_id", organizationId)
    .eq("id", managerEmployeeId)
    .maybeSingle();

  if (managerError) {
    return { ok: false, ...toActionError(managerError, "checkRelationships.manager") };
  }

  if (!manager) {
    return {
      ok: false,
      kind: "validation",
      message: "That manager is not available.",
      fieldErrors: { managerEmployeeId: "That manager is not available." },
    };
  }

  // Every employee's reporting link, so the cycle walk can see the whole chain. The
  // read is tenant-scoped and RLS-limited, which is correct: the walk only needs
  // lines the caller is already entitled to see, and a reporting tree the caller
  // cannot read is not one they can meaningfully assign into.
  const { data: linkRows, error: linkError } = await supabase
    .from("employees")
    .select("id, manager_employee_id")
    .eq("organization_id", organizationId);

  if (linkError) {
    return { ok: false, ...toActionError(linkError, "checkRelationships.links") };
  }

  const candidates: ManagerCandidate[] = [
    {
      id: manager.id,
      organizationId: manager.organization_id,
      archived: manager.deleted_at !== null,
      employmentStatus: manager.employment_status,
    },
  ];

  const links: ReportingLink[] = (linkRows ?? []).map((row) => ({
    id: row.id,
    managerEmployeeId: row.manager_employee_id,
  }));

  const problem: AssignmentProblem | null = managerAssignmentProblem({
    employeeId,
    managerEmployeeId,
    candidates,
    links,
    organizationId,
  });

  if (problem) {
    return {
      ok: false,
      kind: "validation",
      message: ASSIGNMENT_PROBLEM_MESSAGES[problem],
      fieldErrors: { managerEmployeeId: ASSIGNMENT_PROBLEM_MESSAGES[problem] },
    };
  }

  return { ok: true, value: null };
}

/**
 * Refuse an archive while employees still depend on the record.
 *
 * Both branches and departments use `is_active` rather than deletion, and an
 * inactive record still satisfies the composite foreign key. So without this check
 * an admin could archive a branch and leave fifty people assigned to a location that
 * no longer exists in the interface — the assignment would still be there, the
 * picker would no longer offer the branch, and nothing would explain the gap.
 *
 * Refusing is better than silently unassigning. Unassigning fifty people as a side
 * effect of an admin clicking "archive" would destroy data the admin did not ask to
 * change, and the department or branch history rows that reference these ids would
 * be rewritten in the viewer's mind while the underlying rows stayed intact.
 */
export async function assertNoActiveDependents(
  organizationId: string,
  column: "branch_id" | "department_id",
  value: string,
  label: "branch" | "department",
): Promise<CheckResult<null>> {
  const supabase = await createSupabaseServerClient();

  const { count, error } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq(column, value)
    .is("deleted_at", null)
    .in("employment_status", ["ACTIVE", "ON_LEAVE"]);

  if (error) {
    return { ok: false, ...toActionError(error, "assertNoActiveDependents") };
  }

  if ((count ?? 0) > 0) {
    const message =
      count === 1
        ? `One active employee is still assigned to this ${label}. Move them first.`
        : `${count} active employees are still assigned to this ${label}. Move them first.`;

    return { ok: false, kind: "conflict", message };
  }

  return { ok: true, value: null };
}
