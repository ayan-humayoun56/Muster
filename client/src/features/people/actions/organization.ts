"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/features/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/features/people/lib/audit";
import { PeopleActionError, rethrow, toActionError } from "@/features/people/lib/errors";
import { fieldErrorsFrom } from "@/features/people/lib/relationships";
import type { ActionResult } from "@/features/people/lib/result";
import { actionSuccess } from "@/features/people/lib/result";
import { organizationProfileSchema } from "@/features/people/lib/validation";
import { PROTECTED_ROUTES } from "@/config/routes";

/**
 * Mutations for the organization profile.
 *
 * ## What this action is allowed to change, and what it is not
 *
 * `name`, `slug`, `description`, `timezone`, `locale` and `default_currency` are
 * editable. `id`, `status` and `created_at` are not, and are not present in the
 * schema — a form that could post a `status` would be a form that could suspend
 * the tenant, which is a platform operation and not an organization's to perform on
 * itself.
 *
 * ## Why the slug is a form field at all
 *
 * Changing an organization slug breaks every link anyone has shared. That is
 * allowed, because the slug is the public face of the organization and tenants do
 * legitimately rename themselves — but it is not allowed to collide, and the
 * collision is caught by `organizations_slug_key` and translated into a field error
 * naming the field. The alternative, letting the database decide, produces a
 * constraint-name error nobody can act on.
 */
export async function updateOrganizationProfileAction(
  formData: FormData,
): Promise<ActionResult> {
  // Server-side authorization, independent of whatever the interface rendered.
  // `requirePermission` resolves the organization from the session, so there is no
  // organization id in `formData` to misread — see the module note in
  // `relationships.server.ts` for why that omission is the point.
  const context = await requirePermission("organization.manage");
  const organizationId = context.organization.id;

  const parsed = organizationProfileSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description") ?? undefined,
    timezone: formData.get("timezone"),
    locale: formData.get("locale") || undefined,
    defaultCurrency: formData.get("defaultCurrency"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const { name, slug, description, timezone, locale, defaultCurrency } = parsed.data;

  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("organizations")
      .update({
        name,
        slug,
        description: description ?? null,
        timezone,
        locale: locale ?? null,
        default_currency: defaultCurrency,
      })
      .eq("id", organizationId);

    if (error) rethrow(error);

    await recordAuditEvent({
      organizationId,
      actorUserId: context.user.id,
      actorRole: context.role,
      action: "ORGANIZATION_UPDATED",
      entityType: "organizations",
      entityId: organizationId,
      // The old and new slug, because "what was this organization called before" is
      // the only reason anyone looks at an organization audit row. No other field
      // is recorded: a profile is not sensitive, but the audit trail does not need
      // to be a second copy of the table.
      metadata: { slug },
    });

    // The organization name appears in the shell, the sidebar and the top bar, so
    // the whole protected area is revalidated rather than this page alone.
    revalidatePath(PROTECTED_ROUTES.dashboard, "layout");
    return actionSuccess("Organization settings saved.");
  } catch (error) {
    if (error instanceof PeopleActionError) {
      return { ok: false, kind: error.kind, message: error.message };
    }
    return { ok: false, ...toActionError(error, "updateOrganizationProfile") };
  }
}
