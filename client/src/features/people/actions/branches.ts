"use server";

import { revalidatePath } from "next/cache";

import { PROTECTED_ROUTES } from "@/config/routes";
import { recordAuditEvent } from "@/features/people/lib/audit";
import { PeopleActionError, rethrow, toActionError } from "@/features/people/lib/errors";
import { fieldErrorsFrom } from "@/features/people/lib/relationships";
import { assertNoActiveDependents } from "@/features/people/lib/relationships.server";
import type { ActionResult } from "@/features/people/lib/result";
import { actionSuccess } from "@/features/people/lib/result";
import { branchSchema, readRowId } from "@/features/people/lib/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requirePermission } from "@/features/session";

/**
 * Mutations for branches.
 *
 * ## `is_active`, not deletion
 *
 * `branches` has no `deleted_at`. A branch is deactivated, never removed, because
 * `employees.branch_id` and `employee_employment_history.branch_id` both reference
 * it with `on delete set null (branch_id)`. A hard delete would therefore quietly
 * blank the branch on every employee who ever worked there, and on every historical
 * period — the history table's own name would become a lie.
 *
 * Deactivation is reversible and loses nothing, which is the property that matters
 * for a structure a tenant depends on.
 *
 * ## Who may do what
 *
 * `branches.manage` is held by organization administrators only. HR manages people,
 * not the shape of the organization they sit in. That division is the existing
 * matrix, not a decision made here — `requirePermission` enforces it, and the
 * `branches_write_admin` policy enforces it again in the database.
 */

/** Read the form into the schema, shared by create and update. */
function readBranchForm(formData: FormData) {
  return branchSchema.safeParse({
    name: formData.get("name"),
    code: formData.get("code") || undefined,
    address: formData.get("address") || undefined,
    city: formData.get("city") || undefined,
    country: formData.get("country") || undefined,
    timezone: formData.get("timezone") || undefined,
    // A checkbox is absent from the payload when it is unticked, so the presence of
    // the key is the boolean. `formData.get` alone would coerce an unticked box to
    // `null` and read as "not a boolean", failing validation on a perfectly valid
    // inactive-branch form.
    isActive: formData.get("isActive") !== null,
  });
}

/** Map the schema's camelCase to the table's snake_case, with empty text as NULL. */
function toRow(input: {
  name: string;
  code?: string | undefined;
  address?: string | undefined;
  city?: string | undefined;
  country?: string | undefined;
  timezone?: string | undefined;
  isActive: boolean;
}) {
  return {
    name: input.name,
    code: input.code ?? null,
    address: input.address ?? null,
    city: input.city ?? null,
    country: input.country ?? null,
    timezone: input.timezone ?? null,
    is_active: input.isActive,
  };
}

export async function createBranchAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("branches.manage");
  const organizationId = context.organization.id;

  const parsed = readBranchForm(formData);
  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("branches")
      .insert({ organization_id: organizationId, ...toRow(parsed.data) });

    if (error) rethrow(error);

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "BRANCH_CREATED",
      entityType: "branches",
      metadata: { name: parsed.data.name, code: parsed.data.code ?? null },
    });

    revalidatePath(PROTECTED_ROUTES.branches);
    revalidatePath(PROTECTED_ROUTES.employees);
    return actionSuccess(`Added ${parsed.data.name}.`);
  } catch (error) {
    return { ok: false, ...toActionError(error, "createBranch") };
  }
}

export async function updateBranchAction(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("branches.manage");
  const organizationId = context.organization.id;

  const rowId = readRowId(formData, "branch");
  if (!rowId.ok) {
    return { ok: false, ...rowId.error };
  }
  const id = rowId.id;

  const parsed = readBranchForm(formData);
  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  // A row id is a uuid and nothing more. It is *not* an authorization claim: the
  // `.eq("organization_id", organizationId)` and the `branches_write_admin` policy
  // are what confine the update to this tenant, and a row from another organization
  // updated by an id would match no row at all.
  const wasActive = await readIsActive(organizationId, id);
  if (wasActive === null) {
    return { ok: false, kind: "not_found", message: "That branch no longer exists." };
  }

  if (wasActive && !parsed.data.isActive) {
    const dependents = await assertNoActiveDependents(organizationId, "branch_id", id, "branch");
    if (!dependents.ok) return dependents;
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("branches")
      .update(toRow(parsed.data))
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (error) rethrow(error);

    const deactivated = wasActive && !parsed.data.isActive;
    const reactivated = !wasActive && parsed.data.isActive;

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: deactivated ? "BRANCH_ARCHIVED" : "BRANCH_UPDATED",
      entityType: "branches",
      entityId: id,
      metadata: { name: parsed.data.name, is_active: parsed.data.isActive },
    });

    // The employee list reads branch names, and the employee form offers branches as
    // options. Both are outside the branches page, so revalidating it alone would
    // leave stale names in a picker the user is about to use.
    revalidatePath(PROTECTED_ROUTES.branches);
    revalidatePath(PROTECTED_ROUTES.employees);
    revalidatePath(PROTECTED_ROUTES.departments);

    if (reactivated) {
      return actionSuccess(`${parsed.data.name} is active again.`);
    }
    return actionSuccess(deactivated ? `${parsed.data.name} archived.` : "Branch saved.");
  } catch (error) {
    if (error instanceof PeopleActionError) {
      return { ok: false, kind: error.kind, message: error.message };
    }
    return { ok: false, ...toActionError(error, "updateBranch") };
  }
}

/**
 * Whether a branch is currently active, or `null` when it does not exist here.
 *
 * Read before the write so the deactivation guard and the audit action can be
 * decided from a known previous state rather than from the shape of the submitted
 * form — which is client-controlled, and would let a caller fabricate both a
 * "previously active" and a "no dependents" claim.
 */
async function readIsActive(organizationId: string, branchId: string): Promise<boolean | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("branches")
    .select("is_active")
    .eq("organization_id", organizationId)
    .eq("id", branchId)
    .maybeSingle();

  if (error) {
    // A read failure is not evidence of absence. Treating it as "does not exist"
    // would turn a transient database problem into a misleading "that branch no
    // longer exists", so it is raised instead.
    rethrow(error);
  }

  return data?.is_active ?? null;
}
