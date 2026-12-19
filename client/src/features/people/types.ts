import type { EnumValue, TableRow } from "@/types/database";

import type { AccountState } from "./lib/account-state";

/**
 * Domain types for the organization and people modules.
 *
 * These are *narrower* than the table rows on purpose. A list screen that selects
 * `select *` from `employees` receives salary-adjacent and internal columns it
 * does not render, and every one of them is a value that could later be logged,
 * serialised into a payload, or pasted into a bug report. The row types are used
 * where a full row is genuinely needed, and these projections are used everywhere
 * a value is shown.
 *
 * ## The organization id is never part of an input type
 *
 * None of the mutation input types in this file carry `organization_id`,
 * `user_id`, `role`, `employee_id` or `manager_employee_id` as settable fields.
 * They are resolved server-side from the authenticated session, or they are
 * separate route parameters. This is a type-level expression of the rule in
 * AGENTS.md §3 — see `features/people/lib/validation.ts` for the runtime half.
 */

/** A branch, as the interface needs it. */
export type Branch = Pick<
  TableRow<"branches">,
  | "id"
  | "name"
  | "code"
  | "address"
  | "city"
  | "country"
  | "timezone"
  | "is_active"
  | "created_at"
>;

/** A department, as the interface needs it. */
export type Department = Pick<
  TableRow<"departments">,
  | "id"
  | "name"
  | "code"
  | "description"
  | "branch_id"
  | "manager_employee_id"
  | "is_active"
  | "created_at"
>;

/**
 * The employee columns a list row or profile section needs.
 *
 * Deliberately excludes `user_id`. Whether an employee has an account is a real
 * and separately authorized fact, so it is composed into {@link EmployeeWithAccess}
 * by a dedicated access query rather than being spread through every list.
 */
export type EmployeeSummary = Pick<
  TableRow<"employees">,
  | "id"
  | "employee_number"
  | "first_name"
  | "last_name"
  | "display_name"
  | "email"
  | "phone"
  | "job_title"
  | "employment_status"
  | "hire_date"
  | "termination_date"
  | "avatar_url"
  | "branch_id"
  | "department_id"
  | "manager_employee_id"
  | "deleted_at"
>;

/** A list row: the summary plus the names a table has to print. */
export type EmployeeListRow = EmployeeSummary & {
  branchName: string | null;
  departmentName: string | null;
  managerName: string | null;
};

/** The full employee record a profile page renders. */
export type EmployeeProfile = EmployeeSummary & {
  organizationId: string;
  /**
   * Whether an application account is linked. Never the account's own id.
   *
   * Retained alongside the derived state below because a caller assembling a view
   * needs to know the two facts separately: `hasAccount` answers "does a login exist",
   * and the state answers "can they actually get in". Anything that shows an account
   * control uses the state, not this.
   */
  hasAccount: boolean;
  /**
   * The account state, reduced from `hasAccount` and the membership status.
   *
   * This is the field the interface renders. It is a function of the two columns
   * rather than a fourth stored fact — see `lib/account-state.ts` for why a
   * `account_status` column on `employees` would be a second source of truth for
   * something the existing two already determine.
   */
  accountState: AccountState;
  /** The membership role, when a linked account has one. */
  membershipRole: EnumValue<"membership_role"> | null;
  membershipStatus: EnumValue<"membership_status"> | null;
  branchName: string | null;
  departmentName: string | null;
  managerName: string | null;
};

/** One period of employment history. */
export type EmploymentHistoryEntry = Pick<
  TableRow<"employee_employment_history">,
  | "id"
  | "event_type"
  | "job_title"
  | "employment_status"
  | "branch_id"
  | "department_id"
  | "manager_employee_id"
  | "effective_from"
  | "effective_to"
  | "reason"
  | "created_at"
>;

/** A manager option for the employee form. */
export type ManagerOption = {
  id: string;
  name: string;
  jobTitle: string | null;
  /**
   * The record has been archived.
   *
   * Archived managers are still returned, so a form editing an employee whose
   * manager has since been archived can show that manager rather than silently
   * dropping the value. `managerAssignmentProblem` refuses the choice; the
   * interface labels it so the refusal is explained rather than surprising.
   */
  archived: boolean;
};

/** A branch option for a select control. */
export type BranchOption = {
  id: string;
  name: string;
  isActive: boolean;
};

/** A department option for a select control. */
export type DepartmentOption = {
  id: string;
  name: string;
  isActive: boolean;
};

/** The organization profile, as the settings page needs it. */
export type OrganizationProfile = Pick<
  TableRow<"organizations">,
  | "id"
  | "name"
  | "slug"
  | "description"
  | "timezone"
  | "locale"
  | "default_currency"
  | "logo_url"
  | "status"
  | "created_at"
>;

/** Real workforce counts for the overview. Never fabricated. */
export type WorkforceCounts = {
  employees: number;
  activeEmployees: number;
  branches: number;
  departments: number;
};

/** A search request for the employee list, parsed from the URL. */
export type EmployeeListQuery = {
  search: string;
  status: EnumValue<"employee_status"> | "ALL";
  branchId: string | null;
  departmentId: string | null;
  managerId: string | null;
  includeArchived: boolean;
  sort: "name" | "joined" | "number";
  direction: "asc" | "desc";
  page: number;
  pageSize: number;
};

/** A page of employee list rows. */
export type EmployeeListPage = {
  rows: EmployeeListRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

/** How many employees depend on a branch or department before it can be archived. */
export type StructureImpact = {
  /** Employees currently assigned, excluding archived records. */
  activeEmployees: number;
  /** Names, capped for display, so an admin sees who is affected. */
  sampleNames: string[];
};
