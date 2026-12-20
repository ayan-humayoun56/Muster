"use server";

import { revalidatePath } from "next/cache";

import { PROTECTED_ROUTES, employeeRoute } from "@/config/routes";
import { recordAuditEvent } from "@/features/people/lib/audit";
import { rethrow, toActionError } from "@/features/people/lib/errors";
import type { EmploymentPeriod } from "@/features/people/lib/history";
import { diffEmployment, historyDatesFor, planHistoryTransition } from "@/features/people/lib/history";
import { fieldErrorsFrom } from "@/features/people/lib/relationships";
import { checkEmployeeRelationships } from "@/features/people/lib/relationships.server";
import type { ActionResult } from "@/features/people/lib/result";
import { actionSuccess } from "@/features/people/lib/result";
import { employeeSchema, readRowId } from "@/features/people/lib/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requirePermission } from "@/features/session";
import type { EnumValue } from "@/types/database";

/**
 * Mutations for employee records.
 *
 * ## What every action here does first
 *
 * Resolves the organization from the session, re-checks the relationships the form
 * named, and reads the *current* state from the database before writing. That last
 * step is what keeps the actions honest: the previous state is needed to decide
 * whether anything changed, whether a status change is allowed, and what the audit
 * event should say — and a client cannot be the source for any of those.
 *
 * ## Why the history is written here and not by a trigger
 *
 * `employee_employment_history` is period-based: a change closes the open period and
 * opens a new one, which needs two ordered statements. A trigger could do it, but
 * the *decision* of whether a save is a real change — and which of the five event
 * types it is — is business logic, and business logic in this codebase lives in
 * Server Actions where it can be read, reviewed and tested. `diffEmployment` is a
 * pure function precisely so that decision is testable without a database.
 *
 * The consequence is that history is only recorded for writes that go through these
 * actions. That is acceptable while the application is the only writer, and it is
 * the thing to revisit if a second writer ever appears — the alternative being a
 * trigger that duplicates the same rules in PL/pgSQL, where they would be invisible
 * to the tests.
 */

/* -------------------------------------------------------------------------
 * Form reading
 * ------------------------------------------------------------------------- */

function readEmployeeForm(formData: FormData) {
  return employeeSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    employeeNumber: formData.get("employeeNumber"),
    email: formData.get("email") || undefined,
    phone: formData.get("phone") || undefined,
    jobTitle: formData.get("jobTitle") || undefined,
    branchId: formData.get("branchId") || null,
    departmentId: formData.get("departmentId") || null,
    managerEmployeeId: formData.get("managerEmployeeId") || null,
    hireDate: formData.get("hireDate"),
    employmentStatus: formData.get("employmentStatus"),
    terminationDate: formData.get("terminationDate") || null,
  });
}

/** The employment-relevant fields, in the shape the history logic expects. */
function toPeriod(row: {
  branch_id: string | null;
  department_id: string | null;
  manager_employee_id: string | null;
  job_title: string | null;
  employment_status: EnumValue<"employee_status">;
}): EmploymentPeriod {
  return {
    branchId: row.branch_id,
    departmentId: row.department_id,
    managerEmployeeId: row.manager_employee_id,
    jobTitle: row.job_title,
    employmentStatus: row.employment_status,
  };
}

function toEmployeeRow(input: {
  firstName: string;
  lastName: string;
  employeeNumber: string;
  email?: string | undefined;
  phone?: string | undefined;
  jobTitle?: string | undefined;
  branchId?: string | null;
  departmentId?: string | null;
  managerEmployeeId?: string | null;
  hireDate: string;
  employmentStatus: EnumValue<"employee_status">;
  terminationDate?: string | null;
}) {
  return {
    first_name: input.firstName,
    last_name: input.lastName,
    employee_number: input.employeeNumber,
    email: input.email ?? null,
    phone: input.phone ?? null,
    job_title: input.jobTitle ?? null,
    branch_id: input.branchId ?? null,
    department_id: input.departmentId ?? null,
    manager_employee_id: input.managerEmployeeId ?? null,
    hire_date: input.hireDate,
    employment_status: input.employmentStatus,
    termination_date: input.terminationDate ?? null,
  };
}

/** Today, in the server's timezone, as `YYYY-MM-DD`. */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/* -------------------------------------------------------------------------
 * Create
 * ------------------------------------------------------------------------- */

export async function createEmployeeAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("employees.create");
  const organizationId = context.organization.id;

  const parsed = readEmployeeForm(formData);
  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const input = parsed.data;

  // `employeeId` is null: a new record cannot be its own manager and cannot close a
  // cycle, so the walk only has to ask whether the proposed manager is reachable from
  // itself.
  const relationships = await checkEmployeeRelationships(organizationId, {
    employeeId: null,
    branchId: input.branchId ?? null,
    departmentId: input.departmentId ?? null,
    managerEmployeeId: input.managerEmployeeId ?? null,
  });
  if (!relationships.ok) return relationships;

  try {
    const supabase = await createSupabaseServerClient();

    // No `user_id`. An employee legitimately exists before that person has login
    // credentials — HR records people on their first day and the account is created
    // later, if ever. Writing a user id here would also mean trusting the browser to
    // name the identity, which is exactly the mistake the whole module avoids.
    const { data: inserted, error } = await supabase
      .from("employees")
      .insert({ organization_id: organizationId, ...toEmployeeRow(input) })
      .select("id")
      .single();

    if (error) rethrow(error);

    const employeeId = inserted.id;

    // Open the first employment period. Not optional and not best-effort: the
    // history table is what a later reader consults to know where someone was, and
    // an employee with no open period is an employee whose location is unknown.
    const opened = await openPeriod(supabase, organizationId, employeeId, "JOINED", toPeriod({
      branch_id: input.branchId ?? null,
      department_id: input.departmentId ?? null,
      manager_employee_id: input.managerEmployeeId ?? null,
      job_title: input.jobTitle ?? null,
      employment_status: input.employmentStatus,
    }));

    if (!opened.ok) return opened;

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "EMPLOYEE_CREATED",
      entityType: "employees",
      entityId: employeeId,
      // The employee number and the department, not the name. Enough to identify the
      // row — the id already does — without copying personal data into a table with a
      // different audience.
      metadata: { employee_number: input.employeeNumber },
    });

    revalidatePath(PROTECTED_ROUTES.employees);
    revalidatePath(PROTECTED_ROUTES.dashboard);

    return actionSuccess(`${input.firstName} ${input.lastName} added.`);
  } catch (error) {
    return { ok: false, ...toActionError(error, "createEmployee") };
  }
}

/* -------------------------------------------------------------------------
 * Update
 * ------------------------------------------------------------------------- */

export async function updateEmployeeAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("employees.update");
  const organizationId = context.organization.id;

  const rowId = readRowId(formData, "employee");
  if (!rowId.ok) {
    return { ok: false, ...rowId.error };
  }
  const id = rowId.id;

  const parsed = readEmployeeForm(formData);
  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const input = parsed.data;

  // The previous state, from the database. Everything below — whether this is a
  // real change, which event records it, whether a termination is a reversal — is
  // derived from this and not from the form.
  const before = await readCurrent(organizationId, id);
  if (!before) {
    return { ok: false, kind: "not_found", message: "That employee no longer exists." };
  }

  if (before.deleted_at !== null) {
    return {
      ok: false,
      kind: "conflict",
      message: "That employee is archived. Restore them before editing.",
    };
  }

  // The employee number identifies a person within the organization and is not part
  // of what a routine edit changes. Reassigning it through the ordinary form would
  // mean the value in a payroll export and the value in the history rows stop
  // matching, for no operational benefit. It is set once, at creation.
  if (input.employeeNumber !== before.employee_number) {
    return {
      ok: false,
      kind: "validation",
      message: "An employee number cannot be changed after the record is created.",
      fieldErrors: {
        employeeNumber: "An employee number cannot be changed after the record is created.",
      },
    };
  }

  const relationships = await checkEmployeeRelationships(organizationId, {
    employeeId: id,
    branchId: input.branchId ?? null,
    departmentId: input.departmentId ?? null,
    managerEmployeeId: input.managerEmployeeId ?? null,
  });
  if (!relationships.ok) return relationships;

  const beforePeriod = toPeriod(before);
  const afterPeriod = toPeriod({
    branch_id: input.branchId ?? null,
    department_id: input.departmentId ?? null,
    manager_employee_id: input.managerEmployeeId ?? null,
    job_title: input.jobTitle ?? null,
    employment_status: input.employmentStatus,
  });

  const eventType = diffEmployment(beforePeriod, afterPeriod);

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("employees")
      .update(toEmployeeRow(input))
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (error) rethrow(error);

    if (eventType) {
      const dates = historyDatesFor(today());
      const plan = planHistoryTransition(eventType, {
        closeOpenOn: dates.closeOpenOn,
        newPeriodFrom: dates.newPeriodFrom,
        period: afterPeriod,
      });

      const recorded = await recordTransition(
        supabase,
        organizationId,
        id,
        plan.close,
        plan.open,
        context.user.id,
      );

      if (!recorded.ok) return recorded;
    }

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action:
        before.employment_status !== input.employmentStatus
          ? "EMPLOYEE_STATUS_CHANGED"
          : "EMPLOYEE_UPDATED",
      entityType: "employees",
      entityId: id,
      // Which fields moved, not what they moved to. The history table holds the
      // values; the audit row only needs to say that a change happened and where to
      // find it.
      metadata: { event: eventType ?? "no_workflow_change" },
    });

    revalidatePath(employeeRoute(id));
    revalidatePath(PROTECTED_ROUTES.employees);
    revalidatePath(PROTECTED_ROUTES.dashboard);

    return actionSuccess(`${input.firstName} ${input.lastName} updated.`);
  } catch (error) {
    return { ok: false, ...toActionError(error, "updateEmployee") };
  }
}

/* -------------------------------------------------------------------------
 * Status
 * ------------------------------------------------------------------------- */

/**
 * Change employment status on its own.
 *
 * Separate from the general edit because status is the one field with a coupling
 * the schema enforces: `employees_termination_consistent` ties
 * `employment_status = 'TERMINATED'` to a non-null `termination_date` in both
 * directions. A form that could set one without the other would produce a save that
 * fails with a constraint name, so the two are set together here.
 *
 * Termination is also not undone by setting the status back to `ACTIVE`. Doing so
 * would require clearing `termination_date`, and a record that says someone left and
 * then did not is a rewrite of history rather than a correction of it. Restoring an
 * employee is a separate question with a separate audit trail, and the interface
 * offers it as "end employment" and "re-activate" rather than a free status picker.
 */
export async function changeEmploymentStatusAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("employees.update");
  const organizationId = context.organization.id;

  const rowId = readRowId(formData, "employee");
  if (!rowId.ok) {
    return { ok: false, ...rowId.error };
  }
  const id = rowId.id;

  const parsedStatus = readStatus(formData.get("employmentStatus"));
  if (!parsedStatus) {
    return { ok: false, kind: "validation", message: "That status is not one of the options." };
  }

  const before = await readCurrent(organizationId, id);
  if (!before) {
    return { ok: false, kind: "not_found", message: "That employee no longer exists." };
  }

  if (before.deleted_at !== null) {
    return { ok: false, kind: "conflict", message: "Restore that employee first." };
  }

  const wasTerminated = before.employment_status === "TERMINATED";
  const willTerminate = parsedStatus === "TERMINATED";

  if (wasTerminated && !willTerminate) {
    return {
      ok: false,
      kind: "conflict",
      message: "That employment has ended and cannot be un-ended here.",
    };
  }

  if (before.employment_status === parsedStatus) {
    return { ok: false, kind: "validation", message: "That is already their current status." };
  }

  // A termination is dated today unless the caller supplies a date, which an
  // administrator correcting a payroll record legitimately does.
  const terminationDate = willTerminate
    ? readDate(formData.get("terminationDate")) ?? today()
    : null;

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("employees")
      .update({
        employment_status: parsedStatus,
        termination_date: terminationDate,
      })
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (error) rethrow(error);

    const dates = historyDatesFor(today());
    const plan = planHistoryTransition(willTerminate ? "TERMINATION" : "STATUS_CHANGE", {
      closeOpenOn: dates.closeOpenOn,
      newPeriodFrom: dates.newPeriodFrom,
      period: {
        branchId: before.branch_id,
        departmentId: before.department_id,
        managerEmployeeId: before.manager_employee_id,
        jobTitle: before.job_title,
        employmentStatus: parsedStatus,
      },
    });

    const recorded = await recordTransition(
      supabase,
      organizationId,
      id,
      plan.close,
      plan.open,
      context.user.id,
    );

    if (!recorded.ok) return recorded;

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "EMPLOYEE_STATUS_CHANGED",
      entityType: "employees",
      entityId: id,
      metadata: { from: before.employment_status, to: parsedStatus },
    });

    revalidatePath(employeeRoute(id));
    revalidatePath(PROTECTED_ROUTES.employees);
    revalidatePath(PROTECTED_ROUTES.dashboard);

    return actionSuccess(
      willTerminate ? "Employment ended." : `Status set to ${labelFor(parsedStatus)}.`,
    );
  } catch (error) {
    return { ok: false, ...toActionError(error, "changeEmploymentStatus") };
  }
}

/* -------------------------------------------------------------------------
 * Archive
 * ------------------------------------------------------------------------- */

/**
 * Archive an employee.
 *
 * Archival sets `deleted_at` and never removes a row, because attendance, task and
 * performance history all reference this record and must survive. The schema
 * enforces the rest: `employees_deleted_requires_inactive` refuses to archive
 * someone whose status is still `ACTIVE`.
 *
 * That constraint is checked here first and reported as an instruction rather than
 * surfaced as a violation. The person operating the screen is not in a position to
 * act on "check constraint employees_deleted_requires_inactive", but they are
 * completely able to end the employment first — and that is the correct order
 * anyway, since a record that was still active until the moment it was hidden was
 * archived for the wrong reason.
 */
export async function archiveEmployeeAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("employees.archive");
  const organizationId = context.organization.id;

  const rowId = readRowId(formData, "employee");
  if (!rowId.ok) {
    return { ok: false, ...rowId.error };
  }
  const id = rowId.id;

  const before = await readCurrent(organizationId, id);
  if (!before) {
    return { ok: false, kind: "not_found", message: "That employee no longer exists." };
  }

  if (before.deleted_at !== null) {
    return { ok: false, kind: "validation", message: "That employee is already archived." };
  }

  if (before.employment_status === "ACTIVE") {
    return {
      ok: false,
      kind: "conflict",
      message: "End or pause this employment before archiving the record.",
    };
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("employees")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (error) rethrow(error);

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "EMPLOYEE_ARCHIVED",
      entityType: "employees",
      entityId: id,
      metadata: { employment_status: before.employment_status },
    });

    revalidatePath(employeeRoute(id));
    revalidatePath(PROTECTED_ROUTES.employees);
    revalidatePath(PROTECTED_ROUTES.dashboard);

    return actionSuccess("Employee archived. Their history has been kept.");
  } catch (error) {
    return { ok: false, ...toActionError(error, "archiveEmployee") };
  }
}

/**
 * Bring an archived record back.
 *
 * The reverse of archival, and the only way `deleted_at` is ever cleared. Permitted
 * to `employees.archive` rather than `employees.update` because undoing an archival
 * decision is the same decision, not an edit of the person.
 */
export async function restoreEmployeeAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("employees.archive");
  const organizationId = context.organization.id;

  const rowId = readRowId(formData, "employee");
  if (!rowId.ok) {
    return { ok: false, ...rowId.error };
  }
  const id = rowId.id;

  const before = await readCurrent(organizationId, id);
  if (!before) {
    return { ok: false, kind: "not_found", message: "That employee no longer exists." };
  }

  if (before.deleted_at === null) {
    return { ok: false, kind: "validation", message: "That employee is not archived." };
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("employees")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (error) rethrow(error);

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "EMPLOYEE_UPDATED",
      entityType: "employees",
      entityId: id,
      metadata: { restored: true },
    });

    revalidatePath(employeeRoute(id));
    revalidatePath(PROTECTED_ROUTES.employees);

    return actionSuccess("Employee restored.");
  } catch (error) {
    return { ok: false, ...toActionError(error, "restoreEmployee") };
  }
}

/* -------------------------------------------------------------------------
 * Internals
 * ------------------------------------------------------------------------- */

type CurrentEmployee = {
  employee_number: string;
  branch_id: string | null;
  department_id: string | null;
  manager_employee_id: string | null;
  job_title: string | null;
  employment_status: EnumValue<"employee_status">;
  hire_date: string;
  termination_date: string | null;
  deleted_at: string | null;
};

/** The employee's current stored state, or `null` when not visible in this tenant. */
async function readCurrent(
  organizationId: string,
  employeeId: string,
): Promise<CurrentEmployee | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("employees")
    .select(
      "employee_number, branch_id, department_id, manager_employee_id, job_title, employment_status, hire_date, termination_date, deleted_at",
    )
    .eq("organization_id", organizationId)
    .eq("id", employeeId)
    .maybeSingle();

  if (error) {
    rethrow(error);
  }

  return data as CurrentEmployee | null;
}

/** Open the first period for a newly created employee. */
async function openPeriod(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  organizationId: string,
  employeeId: string,
  eventType: EnumValue<"employment_history_event_type">,
  period: EmploymentPeriod,
): Promise<{ ok: true } | ActionResult> {
  const { error } = await supabase.from("employee_employment_history").insert({
    organization_id: organizationId,
    employee_id: employeeId,
    event_type: eventType,
    branch_id: period.branchId,
    department_id: period.departmentId,
    manager_employee_id: period.managerEmployeeId,
    job_title: period.jobTitle,
    employment_status: period.employmentStatus,
    effective_from: today(),
    effective_to: null,
  });

  if (error) {
    return { ok: false, ...toActionError(error, "openEmploymentPeriod") };
  }

  return { ok: true };
}

/**
 * Close the open period and open a new one, in that order.
 *
 * The order is not a preference. `employee_employment_history_one_open_period` is a
 * unique index on `employee_id where effective_to is null`, so inserting the new
 * period before closing the old one is a unique violation. Closing first is
 * therefore the only sequence that works, and it is written in one place so the
 * constraint and the code cannot be read in isolation and assumed to agree.
 *
 * ## The compensating write
 *
 * If the open fails, the employee is left with no open period. The schema permits
 * it — the index says "at most one" — but it is a real gap: "where is this person
 * now" would return nothing. So the close is rolled back, restoring the previous
 * period as the open one, and the failure is reported.
 *
 * This cannot be a transaction. PostgREST has no multi-statement transaction, and
 * adding a SECURITY DEFINER function to wrap it would be a privileged database path
 * introduced to serve one interface — exactly the trade AGENTS.md §2 warns about.
 * The compensating write is honest about what it is: a best-effort repair, not an
 * atomic guarantee, which is why a failure is logged as well as returned.
 */
async function recordTransition(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  organizationId: string,
  employeeId: string,
  close: { effectiveTo: string } | null,
  open: {
    eventType: EnumValue<"employment_history_event_type">;
    closeOpenOn: string;
    newPeriodFrom: string;
    period: EmploymentPeriod;
  },
  actorUserId: string,
): Promise<{ ok: true } | ActionResult> {
  if (close) {
    const { error } = await supabase
      .from("employee_employment_history")
      .update({ effective_to: close.effectiveTo })
      .eq("organization_id", organizationId)
      .eq("employee_id", employeeId)
      .is("effective_to", null);

    if (error) {
      return { ok: false, ...toActionError(error, "closeEmploymentPeriod") };
    }
  }

  const { error: openError } = await supabase.from("employee_employment_history").insert({
    organization_id: organizationId,
    employee_id: employeeId,
    event_type: open.eventType,
    branch_id: open.period.branchId,
    department_id: open.period.departmentId,
    manager_employee_id: open.period.managerEmployeeId,
    job_title: open.period.jobTitle,
    employment_status: open.period.employmentStatus,
    effective_from: open.newPeriodFrom,
    effective_to: null,
    created_by: actorUserId,
  });

  if (openError) {
    if (close) {
      const { error: restoreError } = await supabase
        .from("employee_employment_history")
        .update({ effective_to: null })
        .eq("organization_id", organizationId)
        .eq("employee_id", employeeId)
        .eq("effective_to", close.effectiveTo);

      if (restoreError) {
        console.error("[people] employment history could not be restored after a failed open");
      }
    }

    return {
      ok: false,
      kind: "conflict",
      message:
        "That change was saved, but the employment history could not be updated. An administrator should check this record.",
    };
  }

  return { ok: true };
}

const EMPLOYMENT_STATUSES = [
  "ACTIVE",
  "ON_LEAVE",
  "SUSPENDED",
  "INACTIVE",
  "TERMINATED",
] as const satisfies readonly EnumValue<"employee_status">[];

/**
 * Accept an employment status from a form.
 *
 * The enum list is written out rather than imported from the database types, so that
 * adding a status to the schema is a deliberate edit in two visible places instead of
 * a change that silently widens what this form accepts. The `satisfies` clause is
 * what keeps the two in step: a typo in a status string is a compile error, and a
 * status removed from the schema is a compile error too.
 */
function readStatus(
  value: FormDataEntryValue | null,
): EnumValue<"employee_status"> | null {
  if (typeof value !== "string") return null;
  return (EMPLOYMENT_STATUSES as readonly string[]).includes(value)
    ? (value as EnumValue<"employee_status">)
    : null;
}

function readDate(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return value;
}

function labelFor(status: EnumValue<"employee_status">): string {
  switch (status) {
    case "ACTIVE":
      return "active";
    case "ON_LEAVE":
      return "on leave";
    case "SUSPENDED":
      return "suspended";
    case "INACTIVE":
      return "inactive";
    case "TERMINATED":
      return "terminated";
  }
}
