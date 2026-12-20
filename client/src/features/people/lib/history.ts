import type { EnumValue } from "@/types/database";

/**
 * Employment-history period logic.
 *
 * `employee_employment_history` is a slowly-changing-dimension table: each row is a
 * period an employee spent in one configuration, and `effective_to is null` marks
 * the period that is still open. Two constraints shape how it can be written:
 *
 *   - `employee_employment_history_one_open_period` — a partial unique index on
 *     `(employee_id) where effective_to is null`. An employee may have at most one
 *     open period, so a new one cannot be inserted before the previous is closed.
 *   - `employee_employment_history_dates_ordered` — `effective_to >= effective_from`.
 *
 * Neither is deferrable, so the close and the open are two statements in a fixed
 * order. Getting that order wrong produces a unique violation, which is why the
 * sequence lives in one tested function rather than being written at each call site.
 *
 * Note the unique index is on `employee_id` alone and not on
 * `(organization_id, employee_id)`. That is safe — `employees.id` is a primary key
 * and therefore globally unique — but it does mean the index cannot be reused to
 * scope by tenant.
 */

/** One employment configuration, as history records it. */
export type EmploymentPeriod = {
  branchId: string | null;
  departmentId: string | null;
  managerEmployeeId: string | null;
  jobTitle: string | null;
  employmentStatus: EnumValue<"employee_status">;
};

/** A new period, and what to write when closing the previous one. */
export type HistoryTransition = {
  eventType: EnumValue<"employment_history_event_type">;
  /** Closes the open period on this date. */
  closeOpenOn: string;
  /** Opens the new period from this date. */
  newPeriodFrom: string;
  period: EmploymentPeriod;
  reason?: string | undefined;
};

/**
 * What an employee record changed, and the event that should record it.
 *
 * Returns `null` when nothing changed, because the common case — someone opens the
 * edit form and saves without touching a field — must not produce a history row. A
 * trail that records every save as a change trains people to ignore it.
 *
 * The order of the comparisons is the priority order. A change that alters both
 * department and status produces a single `STATUS_CHANGE` rather than two rows,
 * because the period model stores one configuration per period: two rows would
 * describe a state that never existed.
 */
export function diffEmployment(
  before: EmploymentPeriod,
  after: EmploymentPeriod,
): EnumValue<"employment_history_event_type"> | null {
  if (before.employmentStatus !== after.employmentStatus) {
    return after.employmentStatus === "TERMINATED" ? "TERMINATION" : "STATUS_CHANGE";
  }

  if (before.departmentId !== after.departmentId) return "DEPARTMENT_CHANGE";
  if (before.branchId !== after.branchId) return "BRANCH_CHANGE";
  if (before.managerEmployeeId !== after.managerEmployeeId) return "ROLE_CHANGE";
  if (before.jobTitle !== after.jobTitle) return "PROMOTION";

  return null;
}

/**
 * The statements needed to record a transition, in the order they must run.
 *
 * Returned rather than executed so the ordering is testable without a database, and
 * so the caller performs both writes with the same user-scoped client. `close` is
 * always emitted before `open`: the unique index on the open period rejects the
 * reverse order.
 */
export function planHistoryTransition(
  eventType: EnumValue<"employment_history_event_type">,
  transition: Omit<HistoryTransition, "eventType">,
): { close: { effectiveTo: string } | null; open: HistoryTransition } {
  return {
    close: { effectiveTo: transition.closeOpenOn },
    open: { eventType, ...transition },
  };
}

/**
 * A sensible close/open date pair for a change made today.
 *
 * The existing open period is closed on the same day the new one starts. Both rows
 * then carry the same `effective_to`/`effective_from`, and
 * `effective_to >= effective_from` holds as an equality.
 *
 * A change dated in the future is a correction, not a plan, so the history would be
 * wrong; the form uses today's date in the server's timezone and the user does not
 * choose it.
 */
export function historyDatesFor(today: string): { closeOpenOn: string; newPeriodFrom: string } {
  return { closeOpenOn: today, newPeriodFrom: today };
}
