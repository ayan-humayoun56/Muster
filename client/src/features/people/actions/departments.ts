"use server";

import { revalidatePath } from "next/cache";

import { PROTECTED_ROUTES } from "@/config/routes";
import { recordAuditEvent } from "@/features/people/lib/audit";
import { rethrow, toActionError } from "@/features/people/lib/errors";
import { fieldErrorsFrom } from "@/features/people/lib/relationships";
import { assertNoActiveDependents } from "@/features/people/lib/relationships.server";
import type { ActionResult } from "@/features/people/lib/result";
import { actionSuccess } from "@/features/people/lib/result";
import { departmentSchema, readRowId } from "@/features/people/lib/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requirePermission } from "@/features/session";

/**
 * Mutations for departments.
 *
 * Structurally these mirror the branch actions, and that symmetry is worth the
 * repetition: the two tables have the same lifecycle (`is_active` rather than
 * deletion, because both are referenced from `employees` and from
 * `employee_employment_history` with a composite foreign key), the same permission,
 * and the same "refuse to archive while people are assigned" rule. A shared generic
 * helper would have to be parameterised on table, column and message across both,
 * which is three strings and a cast in exchange for removing about thirty lines.
 * The two are kept separate so each can be read on its own.
 *
 * ## The branch is a relationship, so it is re-checked
 *
 * `branchId` arrives from a select on the form, and a select can be tampered with
 * exactly like a text input. It is re-read from the database scoped to the caller's
 * organization before being written. The composite foreign key
 * `departments_branch_fkey` — added in `20260115140000`, which replaced the original
 * plain `branch_id -> branches(id)` reference — would refuse the write anyway, but a
 * constraint name is not something a person can act on.
 */

function readDepartmentForm(formData: FormData) {
  return departmentSchema.safeParse({
    name: formData.get("name"),
    code: formData.get("code") || undefined,
    description: formData.get("description") || undefined,
    branchId: formData.get("branchId") || null,
    isActive: formData.get("isActive") !== null,
  });
}

function toRow(input: {
  name: string;
  code?: string | undefined;
  description?: string | undefined;
  branchId?: string | null;
  isActive: boolean;
}) {
  return {
    name: input.name,
    code: input.code ?? null,
    description: input.description ?? null,
    branch_id: input.branchId ?? null,
    is_active: input.isActive,
  };
}

export async function createDepartmentAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("departments.manage");
  const organizationId = context.organization.id;

  const parsed = readDepartmentForm(formData);
  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const branch = await checkBranch(organizationId, parsed.data.branchId ?? null);
  if (!branch.ok) return branch;

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("departments")
      .insert({ organization_id: organizationId, ...toRow(parsed.data) });

    if (error) rethrow(error);

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "DEPARTMENT_CREATED",
      entityType: "departments",
      metadata: { name: parsed.data.name, code: parsed.data.code ?? null },
    });

    revalidatePath(PROTECTED_ROUTES.departments);
    revalidatePath(PROTECTED_ROUTES.employees);
    return actionSuccess(`Added ${parsed.data.name}.`);
  } catch (error) {
    return { ok: false, ...toActionError(error, "createDepartment") };
  }
}

export async function updateDepartmentAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("departments.manage");
  const organizationId = context.organization.id;

  const rowId = readRowId(formData, "department");
  if (!rowId.ok) {
    return { ok: false, ...rowId.error };
  }
  const id = rowId.id;

  const parsed = readDepartmentForm(formData);
  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const branch = await checkBranch(organizationId, parsed.data.branchId ?? null);
  if (!branch.ok) return branch;

  const wasActive = await readIsActive(organizationId, id);
  if (wasActive === null) {
    return { ok: false, kind: "not_found", message: "That department no longer exists." };
  }

  if (wasActive && !parsed.data.isActive) {
    const dependents = await assertNoActiveDependents(
      organizationId,
      "department_id",
      id,
      "department",
    );
    if (!dependents.ok) return dependents;
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("departments")
      .update(toRow(parsed.data))
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (error) rethrow(error);

    const deactivated = wasActive && !parsed.data.isActive;

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: deactivated ? "DEPARTMENT_ARCHIVED" : "DEPARTMENT_UPDATED",
      entityType: "departments",
      entityId: id,
      metadata: { name: parsed.data.name, is_active: parsed.data.isActive },
    });

    // Deliberately the same two paths as `createDepartment`. A department name is
    // shown on the roster, and the departments screen itself. `branches` is not
    // among them: a department's parent branch is not changed here, and there is no
    // branches page for a revalidation to reach.
    revalidatePath(PROTECTED_ROUTES.departments);
    revalidatePath(PROTECTED_ROUTES.employees);

    return actionSuccess(deactivated ? `${parsed.data.name} archived.` : "Department saved.");
  } catch (error) {
    return { ok: false, ...toActionError(error, "updateDepartment") };
  }
}

/**
 * Confirm the chosen branch is a live branch of this organization.
 *
 * `null` is valid and means an organization-wide department: the schema comments
 * say so explicitly, because not every tenant is organised geographically. That is
 * a state to support, not missing data, so it is passed through rather than
 * required.
 *
 * A *named* branch that is not available is refused, including one belonging to
 * another organization — reported identically, because distinguishing the two would
 * confirm the existence of another tenant's branch.
 */
async function checkBranch(
  organizationId: string,
  branchId: string | null,
): Promise<{ ok: true } | ActionResult> {
  if (branchId === null) return { ok: true };

  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("branches")
    .select("id, is_active")
    .eq("organization_id", organizationId)
    .eq("id", branchId)
    .maybeSingle();

  if (error) {
    return { ok: false, ...toActionError(error, "checkDepartmentBranch") };
  }

  if (!data) {
    const message = "That branch is not available.";
    return { ok: false, kind: "validation", message, fieldErrors: { branchId: message } };
  }

  if (!data.is_active) {
    const message = "That branch is no longer active.";
    return { ok: false, kind: "validation", message, fieldErrors: { branchId: message } };
  }

  return { ok: true };
}

async function readIsActive(organizationId: string, departmentId: string): Promise<boolean | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("departments")
    .select("is_active")
    .eq("organization_id", organizationId)
    .eq("id", departmentId)
    .maybeSingle();

  if (error) {
    rethrow(error);
  }

  return data?.is_active ?? null;
}
