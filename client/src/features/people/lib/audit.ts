import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { EnumValue, Json } from "@/types/database";

/**
 * Audit writes for the people module.
 *
 * ## Why the actor is passed in rather than read here
 *
 * `audit_logs` has an INSERT policy of
 *
 *     with check (actor_user_id = auth.uid() and (organization_id is null
 *                  or private.is_org_member(organization_id)))
 *
 * so the actor can never be forged — the database compares it to the session
 * itself. The function still takes the id explicitly rather than calling
 * `auth.uid()`, for one practical reason: the caller has already resolved the
 * context, and an extra round trip per mutation is a cost paid on every write.
 *
 * ## Why a failure here is swallowed
 *
 * An audit row is evidence, not the mutation. The business change has already been
 * committed by the time this runs, and the two cannot share a transaction through
 * PostgREST. Rolling the change back because the evidence could not be written
 * would leave the workforce record wrong and the audit trail still empty — strictly
 * worse than the reverse. So the failure is logged and the change stands.
 *
 * What that costs is stated plainly: an audit write can fail silently, and the log
 * is the only place it will show. A scheduled job that reconciles
 * `employees.updated_at` against recent audit rows is the intended follow-up and is
 * out of scope here.
 */
export async function recordAuditEvent(input: {
  organizationId: string;
  actorUserId: string;
  actorRole: EnumValue<"membership_role">;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId?: string | null;
  /**
   * Structured detail about the change.
   *
   * Only non-identifying values belong here. Audit rows are readable by every
   * HR admin and organization admin in the tenant, which makes this a wider
   * audience than most HR fields, so names and contact details are not recorded —
   * `entity_id` already identifies the row.
   */
  metadata?: Record<string, Json>;
}): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase.from("audit_logs").insert({
      organization_id: input.organizationId,
      actor_user_id: input.actorUserId,
      actor_role: input.actorRole,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      metadata: input.metadata ?? {},
    });

    if (error) {
      console.error(
        `[audit] ${input.action} could not be recorded (${error.code ?? "no code"})`,
      );
    }
  } catch {
    console.error(`[audit] ${input.action} could not be recorded`);
  }
}

/**
 * The audit actions this module emits.
 *
 * A closed union rather than `string`, so a typo in a Server Action is a compile
 * error. The database column is `text` on purpose — the schema comment says a new
 * action must never require a migration — which means nothing downstream would
 * otherwise catch a misspelling, and an audit trail that silently omits an action is
 * worse than no trail.
 *
 * ## Naming
 *
 * The names are the specification's, and they match the vocabulary already in
 * `backend/supabase/seed.sql` and the audit rows in `docs/employees.md`. Two
 * consequences worth stating, because both were mistakes once already:
 *
 *  - An event is named once. `ROLE_CHANGED` and `EMPLOYEE_ROLE_CHANGED` are not two
 *    spellings of the same thing, and a reviewer reading a log has to be able to
 *    grep for a name and find every occurrence of it.
 *  - Both directions of a reversible transition are named separately. A row saying
 *    "disabled" for a reactivation tells a reader the exact opposite of what
 *    happened, so restoration is `ACCOUNT_RESTORED`, not `ACCOUNT_DISABLED`.
 *
 * The four provisioning and account-lifecycle events below are named but not
 * emitted from here, and `docs/employees.md` says which path writes each one. The
 * union is the vocabulary; it is not a claim that every member is reachable today.
 */
export type AuditAction =
  | "EMPLOYEE_CREATED"
  | "EMPLOYEE_UPDATED"
  | "EMPLOYEE_ARCHIVED"
  | "EMPLOYEE_STATUS_CHANGED"
  | "ROLE_CHANGED"
  | "ACCOUNT_INVITED"
  | "ACCOUNT_ACTIVATED"
  | "ACCOUNT_DISABLED"
  | "ACCOUNT_RESTORED"
  | "BRANCH_CREATED"
  | "BRANCH_UPDATED"
  | "BRANCH_ARCHIVED"
  | "DEPARTMENT_CREATED"
  | "DEPARTMENT_UPDATED"
  | "DEPARTMENT_ARCHIVED"
  | "ORGANIZATION_CREATED"
  | "ORGANIZATION_UPDATED"
  | "FIRST_ADMIN_ASSIGNED"
  | "SALARY_UPDATED";

/** The entities the actions above apply to. */
export type AuditEntityType =
  | "employees"
  | "branches"
  | "departments"
  | "organizations"
  | "organization_members"
  | "compensation";

/** Every action this module can emit, used by the documentation test. */
export const AUDIT_ACTIONS: readonly AuditAction[] = [
  "EMPLOYEE_CREATED",
  "EMPLOYEE_UPDATED",
  "EMPLOYEE_ARCHIVED",
  "EMPLOYEE_STATUS_CHANGED",
  "ROLE_CHANGED",
  "ACCOUNT_INVITED",
  "ACCOUNT_ACTIVATED",
  "ACCOUNT_DISABLED",
  "ACCOUNT_RESTORED",
  "BRANCH_CREATED",
  "BRANCH_UPDATED",
  "BRANCH_ARCHIVED",
  "DEPARTMENT_CREATED",
  "DEPARTMENT_UPDATED",
  "DEPARTMENT_ARCHIVED",
  "ORGANIZATION_CREATED",
  "ORGANIZATION_UPDATED",
  "FIRST_ADMIN_ASSIGNED",
  "SALARY_UPDATED",
];
