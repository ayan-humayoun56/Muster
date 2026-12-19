import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { queryFailure } from "@/features/people/lib/errors";
import { deriveAccountState } from "@/features/people/lib/account-state";
import type {
  Branch,
  BranchOption,
  Department,
  DepartmentOption,
  EmployeeListPage,
  EmployeeListQuery,
  EmployeeListRow,
  EmployeeProfile,
  EmploymentHistoryEntry,
  ManagerOption,
  OrganizationProfile,
  StructureImpact,
  WorkforceCounts,
} from "@/features/people/types";
import type { EnumValue } from "@/types/database";

/**
 * Read queries for the organization and people modules.
 *
 * ## One module, because the RLS boundary is only meaningful in one place
 *
 * Every function here takes `organizationId` from the caller, and every caller
 * obtains that value from `requireAppContext()`. The value is therefore never read
 * from a request, a form or a URL by this layer. The functions are not given a
 * session of their own, so a query issued while rendering one organization's page
 * cannot pick up another's context.
 *
 * Reads run through the *user's* client, never a privileged one. That is what makes
 * `employees_select_scoped` do the filtering: a manager calling {@link listEmployees}
 * receives their reporting tree and not the whole tenant, without this code
 * filtering anything itself. A filter here would be a second, weaker copy of the
 * policy.
 *
 * ## No RPCs or views exist
 *
 * The schema defines no views and exposes no functions, so search, filtering,
 * sorting and counting are all expressed as PostgREST queries. That is a deliberate
 * consequence of keeping every authorization decision inside a policy.
 */

/** Columns a list row needs, resolved through PostgREST embeds. */
const LIST_SELECT = `
  id,
  employee_number,
  first_name,
  last_name,
  display_name,
  email,
  phone,
  job_title,
  employment_status,
  hire_date,
  termination_date,
  avatar_url,
  branch_id,
  department_id,
  manager_employee_id,
  deleted_at,
  branch:branches ( name ),
  department:departments ( name ),
  manager:employees!employees_manager_fkey ( display_name )
` as const;

/** The shape PostgREST returns for {@link LIST_SELECT}. */
type ListSelectRow = {
  id: string;
  employee_number: string;
  first_name: string;
  last_name: string;
  display_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  employment_status: EnumValue<"employee_status">;
  hire_date: string;
  termination_date: string | null;
  avatar_url: string | null;
  branch_id: string | null;
  department_id: string | null;
  manager_employee_id: string | null;
  deleted_at: string | null;
  branch: { name: string } | { name: string }[] | null;
  department: { name: string } | { name: string }[] | null;
  manager: { display_name: string } | { display_name: string }[] | null;
};

/**
 * PostgREST returns an embed as an array even when the foreign key is unique, and
 * returns `null` for a missing one. Both shapes reach this function, so the unwrap
 * is done once here rather than at every read site.
 */
function one<T>(value: T | T[] | null): T | null {
  if (value === null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/* -------------------------------------------------------------------------
 * Employees
 * ------------------------------------------------------------------------- */

/**
 * One page of employees, filtered and sorted in the database.
 *
 * ## Why the filtering happens here and not in React
 *
 * A client-side filter over a fetched array is only correct while the array holds
 * every row. It does not: the query is paginated, so a filter applied after the
 * fetch would match within one page and silently disagree with the total shown in
 * the pager. Every filter is therefore translated into a PostgREST filter, and the
 * count comes from the same query so the two can never disagree.
 *
 * ## Search
 *
 * `.or()` with `ilike` covers the fields a person would actually search by — name,
 * employee number, email and job title — across `first_name` and `last_name`
 * separately as well as the generated `display_name`, so "Ayesha Khan" and "Khan"
 * both find the row.
 *
 * The value is interpolated into the filter string, which means it has to be
 * escaped. A raw `%`, `.` or `,` would change the meaning of the pattern, and an
 * unescaped comma or parenthesis would alter the filter expression itself. That is
 * not an injection into SQL — PostgREST still parses the string as a filter — but it
 * is a way to make the search return rows the user did not ask for, or none.
 */
export async function listEmployees(
  organizationId: string,
  query: EmployeeListQuery,
): Promise<EmployeeListPage> {
  const supabase = await createSupabaseServerClient();

  let builder = supabase
    .from("employees")
    .select(LIST_SELECT, { count: "exact" })
    .eq("organization_id", organizationId);

  // Archived employees are hidden by default. `deleted_at` is the archival flag,
  // and an archived employee is still a real record — so this is a default rather
  // than a filter that cannot be turned off.
  if (!query.includeArchived) {
    builder = builder.is("deleted_at", null);
  }

  if (query.status !== "ALL") {
    builder = builder.eq("employment_status", query.status);
  }
  if (query.branchId) builder = builder.eq("branch_id", query.branchId);
  if (query.departmentId) builder = builder.eq("department_id", query.departmentId);
  if (query.managerId) builder = builder.eq("manager_employee_id", query.managerId);

  if (query.search) {
    const pattern = ilikePattern(query.search);
    const filters = [
      `first_name.ilike.${pattern}`,
      `last_name.ilike.${pattern}`,
      `display_name.ilike.${pattern}`,
      `employee_number.ilike.${pattern}`,
      `email.ilike.${pattern}`,
      `job_title.ilike.${pattern}`,
    ];
    builder = builder.or(filters.join(","));
  }

  const ordering = sortOrdering(query);
  builder = builder.order(ordering.column, {
    ascending: query.direction === "asc",
    nullsFirst: false,
  });

  const from = (query.page - 1) * query.pageSize;
  const { data, error, count } = await builder.range(from, from + query.pageSize - 1);

  if (error) {
    queryFailure(error, "listEmployees");
  }

  const total = count ?? 0;
  const rows = (data as unknown as ListSelectRow[] | null)?.map(toListRow) ?? [];

  return {
    rows,
    total,
    page: query.page,
    pageSize: query.pageSize,
    // At least one page, so a pager never renders "page 1 of 0".
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

/**
 * Escape a search term for a PostgREST `ilike` pattern.
 *
 * Three characters carry meaning in the pattern itself — `%` and `_` are wildcards,
 * and `\` escapes — and the filter grammar adds a fourth: a comma separates
 * alternatives and a parenthesis groups them. A search for `Smith, Jr` would
 * otherwise be read as two alternatives and return people called Jr.
 *
 * The result matches literally, which is the behaviour a person typing into a
 * search box expects. Supporting wildcards in a search field is a feature nobody
 * asked for.
 */
export function ilikePattern(value: string): string {
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_")
    .replace(/,/g, "\\,")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

  return `%${escaped}%`;
}

function sortOrdering(query: EmployeeListQuery): { column: string } {
  switch (query.sort) {
    case "joined":
      return { column: "hire_date" };
    case "number":
      return { column: "employee_number" };
    case "name":
    default:
      // `display_name` is generated and stored, so this is a real indexed sort
      // rather than an expression over two columns.
      return { column: "display_name" };
  }
}

function toListRow(row: ListSelectRow): EmployeeListRow {
  return {
    id: row.id,
    employee_number: row.employee_number,
    first_name: row.first_name,
    last_name: row.last_name,
    display_name: row.display_name,
    email: row.email,
    phone: row.phone,
    job_title: row.job_title,
    employment_status: row.employment_status,
    hire_date: row.hire_date,
    termination_date: row.termination_date,
    avatar_url: row.avatar_url,
    branch_id: row.branch_id,
    department_id: row.department_id,
    manager_employee_id: row.manager_employee_id,
    deleted_at: row.deleted_at,
    branchName: one(row.branch)?.name ?? null,
    departmentName: one(row.department)?.name ?? null,
    managerName: one(row.manager)?.display_name ?? null,
  };
}

/** A single employee, or `null` when it is not visible to this caller. */
export async function getEmployeeProfile(
  organizationId: string,
  employeeId: string,
): Promise<EmployeeProfile | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("employees")
    .select(LIST_SELECT)
    .eq("organization_id", organizationId)
    .eq("id", employeeId)
    .maybeSingle();

  if (error) {
    queryFailure(error, "getEmployeeProfile");
  }

  if (!data) return null;

  const row = data as unknown as ListSelectRow;
  const access = await getEmployeeAccess(organizationId, employeeId);

  return {
    ...toListRow(row),
    organizationId,
    hasAccount: access.hasAccount,
    accountState: deriveAccountState(access),
    membershipRole: access.role,
    membershipStatus: access.membershipStatus,
  };
}

/**
 * Whether an employee has a linked account, and their membership role.
 *
 * Separate from the employee read because it is a different authorization question:
 * the employee row is scoped by reporting line, while the membership is read from
 * `organization_members`, which the caller can read for their own row and for
 * anyone whose employee record they can already see.
 *
 * Only a boolean and the role come back. The linked `user_id` is never returned to
 * the interface, because it is an internal join key with no use in the product, and
 * exposing it invites it being used as a client-side identity.
 *
 * The field is named `membershipStatus` rather than `status` so the return value is
 * assignable to `AccountFacts` and `deriveAccountState` can be called on it directly.
 * A generic `status` beside `hasAccount` reads as the account's status, which is
 * the confusion this whole module exists to remove.
 */
export async function getEmployeeAccess(
  organizationId: string,
  employeeId: string,
): Promise<{
  hasAccount: boolean;
  role: EnumValue<"membership_role"> | null;
  membershipStatus: EnumValue<"membership_status"> | null;
}> {
  const supabase = await createSupabaseServerClient();

  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("user_id")
    .eq("organization_id", organizationId)
    .eq("id", employeeId)
    .maybeSingle();

  if (employeeError) {
    queryFailure(employeeError, "getEmployeeAccess.employee");
  }

  if (!employee?.user_id) {
    return { hasAccount: false, role: null, membershipStatus: null };
  }

  const { data, error } = await supabase
    .from("organization_members")
    .select("role, status")
    .eq("organization_id", organizationId)
    .eq("user_id", employee.user_id)
    .maybeSingle();

  if (error) {
    queryFailure(error, "getEmployeeAccess.membership");
  }

  return {
    hasAccount: true,
    role: data?.role ?? null,
    membershipStatus: data?.status ?? null,
  };
}

/** Employment history, newest period first. */
export async function listEmploymentHistory(
  organizationId: string,
  employeeId: string,
): Promise<EmploymentHistoryEntry[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("employee_employment_history")
    .select(
      "id, event_type, job_title, employment_status, branch_id, department_id, manager_employee_id, effective_from, effective_to, reason, created_at",
    )
    .eq("organization_id", organizationId)
    .eq("employee_id", employeeId)
    .order("effective_from", { ascending: false });

  if (error) {
    queryFailure(error, "listEmploymentHistory");
  }

  return (data ?? []) as EmploymentHistoryEntry[];
}

/**
 * Every employee's reporting link, for the cycle check.
 *
 * The whole tenant, and only two columns. A per-candidate recursive query would be
 * cheaper in the common case and considerably more complex; this is read once per
 * employee save, and `id` plus `manager_employee_id` is about as small as a row
 * gets. RLS decides which rows are visible, so a manager cannot use this to learn
 * the shape of a reporting line they are not entitled to see.
 */
export async function getReportingLinks(
  organizationId: string,
): Promise<{ id: string; managerEmployeeId: string | null }[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("employees")
    .select("id, manager_employee_id")
    .eq("organization_id", organizationId);

  if (error) {
    queryFailure(error, "getReportingLinks");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    managerEmployeeId: row.manager_employee_id,
  }));
}

/**
 * Who may be chosen as a manager.
 *
 * Archived records are included, and flagged rather than filtered, because the
 * alternative is worse than a stale option. If an employee's manager has been
 * archived and the option list hides them, the edit form renders an empty select
 * for a value that is still on the row — and the person editing either clears it
 * by accident or cannot tell why the current manager is not shown. Returning the
 * record lets the interface display it as unavailable and say why.
 *
 * This is safe because it is a read of a tenant-scoped list, `can_access_employee`
 * does not exclude archived rows, and the *choice* is refused server-side by
 * `managerAssignmentProblem`. Nothing about including the row makes an archived
 * manager assignable; it only makes the refusal legible.
 */
export async function listManagerOptions(
  organizationId: string,
): Promise<ManagerOption[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("employees")
    .select("id, display_name, job_title, employee_number, deleted_at")
    .eq("organization_id", organizationId)
    .order("display_name", { ascending: true });

  if (error) {
    queryFailure(error, "listManagerOptions");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    // `display_name` is a stored generated column and is `NOT NULL` in practice, but
    // the generated type admits null. Coalescing here rather than widening
    // `ManagerOption.name` to `string | null`, because every caller renders this in a
    // label and a `?? ""` there would produce an unselectable blank entry.
    name: row.display_name ?? `${row.employee_number}`,
    jobTitle: row.job_title,
    archived: row.deleted_at !== null,
  }));
}

/* -------------------------------------------------------------------------
 * Structure
 * ------------------------------------------------------------------------- */

export async function listBranches(
  organizationId: string,
  options: { search?: string; includeInactive?: boolean } = {},
): Promise<Branch[]> {
  const supabase = await createSupabaseServerClient();

  let builder = supabase
    .from("branches")
    .select("id, name, code, address, city, country, timezone, is_active, created_at")
    .eq("organization_id", organizationId);

  if (!options.includeInactive) {
    builder = builder.eq("is_active", true);
  }

  const { data, error } = await builder.order("name", { ascending: true });

  if (error) {
    queryFailure(error, "listBranches");
  }

  const rows = (data ?? []) as Branch[];
  const search = options.search?.trim().toLowerCase();

  if (!search) return rows;

  return rows.filter(
    (branch) =>
      branch.name.toLowerCase().includes(search) ||
      (branch.code?.toLowerCase().includes(search) ?? false) ||
      (branch.city?.toLowerCase().includes(search) ?? false),
  );
}

export async function listBranchOptions(organizationId: string): Promise<BranchOption[]> {
  const branches = await listBranches(organizationId, { includeInactive: true });
  return branches.map((branch) => ({
    id: branch.id,
    name: branch.name,
    isActive: branch.is_active,
  }));
}

export async function listDepartments(
  organizationId: string,
  options: { search?: string; includeInactive?: boolean } = {},
): Promise<Department[]> {
  const supabase = await createSupabaseServerClient();

  let builder = supabase
    .from("departments")
    .select(
      "id, name, code, description, branch_id, manager_employee_id, is_active, created_at",
    )
    .eq("organization_id", organizationId);

  if (!options.includeInactive) {
    builder = builder.eq("is_active", true);
  }

  const { data, error } = await builder.order("name", { ascending: true });

  if (error) {
    queryFailure(error, "listDepartments");
  }

  const rows = (data ?? []) as Department[];
  const search = options.search?.trim().toLowerCase();

  if (!search) return rows;

  return rows.filter(
    (department) =>
      department.name.toLowerCase().includes(search) ||
      (department.code?.toLowerCase().includes(search) ?? false),
  );
}

export async function listDepartmentOptions(
  organizationId: string,
): Promise<DepartmentOption[]> {
  const departments = await listDepartments(organizationId, { includeInactive: true });
  return departments.map((department) => ({
    id: department.id,
    name: department.name,
    isActive: department.is_active,
  }));
}

/**
 * How many employees depend on a branch.
 *
 * Read before an archive, so the interface can refuse rather than orphan. The
 * count excludes archived employees: someone who has left the organization is not
 * a reason to keep a branch open, and their historical `branch_id` is preserved
 * either way.
 */
export async function branchImpact(
  organizationId: string,
  branchId: string,
): Promise<StructureImpact> {
  return structureImpact(organizationId, "branch_id", branchId, "branchImpact");
}

export async function departmentImpact(
  organizationId: string,
  departmentId: string,
): Promise<StructureImpact> {
  return structureImpact(organizationId, "department_id", departmentId, "departmentImpact");
}

async function structureImpact(
  organizationId: string,
  column: "branch_id" | "department_id",
  value: string,
  context: string,
): Promise<StructureImpact> {
  const supabase = await createSupabaseServerClient();

  const { data, error, count } = await supabase
    .from("employees")
    .select("display_name, employee_number", { count: "exact" })
    .eq("organization_id", organizationId)
    .eq(column, value)
    .is("deleted_at", null)
    // An archived record does not need reassigning, and a terminated one has
    // already left. Only people who could still be moved need to be counted.
    .in("employment_status", ["ACTIVE", "ON_LEAVE"])
    .limit(5);

  if (error) {
    queryFailure(error, context);
  }

  return {
    activeEmployees: count ?? 0,
    sampleNames: (data ?? []).map((row) => row.display_name ?? row.employee_number),
  };
}

/* -------------------------------------------------------------------------
 * Organization
 * ------------------------------------------------------------------------- */

export async function getOrganizationProfile(
  organizationId: string,
): Promise<OrganizationProfile | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("organizations")
    .select(
      "id, name, slug, description, timezone, locale, default_currency, logo_url, status, created_at",
    )
    .eq("id", organizationId)
    .maybeSingle();

  if (error) {
    queryFailure(error, "getOrganizationProfile");
  }

  return data as OrganizationProfile | null;
}

/**
 * Real workforce counts for the overview.
 *
 * Every number here is a database count. Nothing is estimated, and a module that
 * does not exist contributes no figure at all rather than a zero, because a zero
 * reads as "we measured and there are none".
 */
export async function getWorkforceCounts(
  organizationId: string,
): Promise<WorkforceCounts> {
  const supabase = await createSupabaseServerClient();

  const [employees, activeEmployees, branches, departments] = await Promise.all([
    countRows(supabase, "employees", organizationId),
    supabase
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("employment_status", "ACTIVE")
      .is("deleted_at", null),
    countRows(supabase, "branches", organizationId),
    countRows(supabase, "departments", organizationId),
  ]);

  if (employees.error) queryFailure(employees.error, "getWorkforceCounts.employees");
  if (activeEmployees.error) {
    queryFailure(activeEmployees.error, "getWorkforceCounts.activeEmployees");
  }
  if (branches.error) queryFailure(branches.error, "getWorkforceCounts.branches");
  if (departments.error) {
    queryFailure(departments.error, "getWorkforceCounts.departments");
  }

  return {
    employees: employees.count ?? 0,
    activeEmployees: activeEmployees.count ?? 0,
    branches: branches.count ?? 0,
    departments: departments.count ?? 0,
  };
}

async function countRows(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  table: "branches" | "departments" | "employees",
  organizationId: string,
) {
  return supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);
}
