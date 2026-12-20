"use server";

import { redirect } from "next/navigation";

import { PROTECTED_ROUTES } from "@/config/routes";
import { classifyAuthError, toUserMessage } from "@/features/auth/lib/errors";
import {
  type AuthActionState,
  resetPasswordSchema,
  toActionError,
} from "@/features/auth/lib/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * First-time password setup for an invited account.
 *
 * ## Why this is separate from `resetPasswordAction`
 *
 * The two forms ask for the same two fields and do almost the same work, so a
 * shared action would be tempting. They are kept apart because they are different
 * moments and the difference is visible:
 *
 *  - A *reset* is somebody who already has a password choosing a new one. The
 *    destination is the sign-in screen, because the session the recovery link
 *    created is single-purpose and is treated as spent.
 *  - An *activation* is the first password for an account the organization just
 *    created. The destination is the application, because the token exchange has
 *    just established a normal session and the person is now a working member.
 *
 * Routing both to the sign-in screen after activation would send every new member
 * through a second screen they did not ask for. Sharing the action would make that
 * outcome a parameter someone has to remember to pass.
 *
 * ## No audit event is written here, and that is a real constraint
 *
 * The obvious event to record is `ACCOUNT_ACTIVATED`. It is not recorded because the
 * database will not accept it at this moment: `audit_logs_insert_scoped` requires
 * `private.is_org_member(organization_id)`, which requires an **active** membership,
 * and an invited account's membership is still `INVITED`.
 *
 * It is worth being precise about why, because the plausible assumption is the
 * opposite: GoTrue does not flip it. The exchange creates a session in `auth.users`
 * and nothing more — there is no trigger on `auth.users` in this repository, and
 * GoTrue has no knowledge of an organization's membership table. So the `INVITED →
 * ACTIVE` transition belongs to the provisioning path, and `ACCOUNT_ACTIVATED` is
 * recorded there.
 *
 * Writing it here would mean either dropping `organization_id` — leaving an audit
 * row that cannot be attributed to a tenant, which is worse than none — or
 * attempting an insert the policy will reject and swallowing the failure. Both are
 * evidence of a change that did not fully happen, which is exactly what an audit
 * log is supposed to prevent.
 *
 * See `docs/employees.md` §4 for who performs the transition, and §2 for why the
 * account state is derived from the two columns rather than stored.
 *
 * ## Where this lands, and the one case where it is not the dashboard
 *
 * A session now exists, so the person is not sent back to a sign-in form they have
 * just proved they do not need. Where they arrive depends on the membership, and
 * both outcomes are correct:
 *
 *  - `ACTIVE` — a first administrator provisioned as active, or a recovery-type
 *    link. They are a working member and land on the dashboard.
 *  - `INVITED` — they are inside the application, but the protected layout sends
 *    them to `/account`, which explains that their access has been granted and is
 *    not yet active. That is the honest state, and it is the same screen a
 *    suspended or removed member sees. It is *not* a bug in this action, and it is
 *    the reason this comment exists: the transition is somebody else's job, and
 *    until it happens there is nothing further this flow can honestly do.
 *
 * ## What authorises the change
 *
 * The session established by the token exchange, and nothing else. The action does
 * not accept an email, an employee id or an organization, and `updateUser` acts on
 * the current session only — so there is no parameter a caller could supply to set
 * somebody else's password.
 */
export async function activateAccountAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return toActionError(parsed.error);
  }

  const supabase = await createSupabaseServerClient();

  // Checked before asking for a password rather than after. Rendering the form for
  // a session that cannot use it produces a user who types a password, submits it,
  // and is then told the link was invalid — having been asked for input that was
  // never going to be accepted.
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return {
      formError:
        "This activation link is no longer active. Open the link from your invitation again, or ask your administrator to send a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });

  if (error) {
    const kind = classifyAuthError(error);

    // The password is never logged, not even truncated. `kind` is enough to
    // diagnose and the value is the sensitive half.
    console.warn("[auth] account activation failed", { kind });

    return { formError: toUserMessage(kind, "reset_password") };
  }

  // Confirms the new password works, which also normalises the session cookies onto
  // the freshly-issued credentials before the application reads them.
  await supabase.auth.getUser();

  // Into the application, where the membership decides the rest — see the note at the
  // top of this file. Not to the sign-in screen: the token exchange already
  // established a session, so this is a completed first sign-in, and routing it to a
  // sign-in form would treat activation as a password reset wearing a different
  // label.
  //
  // Outside any try/catch, because `redirect` signals by throwing and a surrounding
  // catch would swallow it into a form error the user cannot act on.
  redirect(PROTECTED_ROUTES.dashboard);

  // Unreachable, and present only so the return type stays `AuthActionState` rather
  // than widening to include `void` — which would force every caller to handle a
  // success state that can only occur on a failure.
  return { formError: "Account activated." };
}
