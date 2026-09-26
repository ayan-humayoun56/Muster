"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AUTH_ROUTES } from "@/config/routes";
import { classifyAuthError, toUserMessage } from "../lib/errors";
import {
  type AuthActionState,
  forgotPasswordSchema,
  resetPasswordSchema,
  toActionError,
} from "../lib/schemas";

/**
 * Request a password reset email.
 *
 * ## The response is identical whether or not the address exists
 *
 * This is the most important line in the file. `resetPasswordForEmail` behaves
 * differently for a known and an unknown address, but the form reports success
 * either way. Differentiating the two would turn this page into a lookup tool for
 * discovering which email addresses belong to an organization, which is
 * information an outsider should not be able to obtain by typing addresses.
 *
 * ## Where the link points
 *
 * `redirectTo` is a same-origin path this application controls, listed in
 * `[auth] additional_redirect_urls` in `backend/supabase/config.toml`. It is a
 * constant rather than a request value, so a caller cannot redirect the recovery
 * link to a host of their choosing.
 */
export async function forgotPasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });

  if (!parsed.success) {
    return toActionError(parsed.error);
  }

  const { email } = parsed.data;

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getAppOrigin()}${AUTH_ROUTES.resetPassword}`,
    });

    if (error) {
      const kind = classifyAuthError(error);

      // Rate limiting is the one failure worth reporting, because it tells the
      // user to wait rather than implying the request succeeded. Anything else
      // still reports success, for the reason above.
      if (kind === "rate_limited") {
        console.warn("[auth] password reset rate limited");
        return {
          formError: "Too many reset emails have been requested. Wait a few minutes before trying again.",
        };
      }

      // A genuine failure is logged and then hidden behind the same generic
      // success message, so the form cannot be used to probe the auth server.
      console.error("[auth] password reset request failed", { kind });
    }
  } catch (error) {
    // A network or configuration failure must still show something honest rather
    // than claiming an email is on its way. This is the one case where a generic
    // success would be a lie the user acts on.
    console.error("[auth] password reset request threw", { error });
    return {
      formError: "Muster could not reach the authentication service. Check your connection and try again.",
    };
  }

  return { success: true };
}

/**
 * Set a new password on a recovery session.
 *
 * The recovery link establishes a session scoped to this one action, which is
 * what authorises the change. There is no other path: the action does not accept
 * an email, and `updateUser` operates on the current session only. A caller
 * cannot reset somebody else's password by supplying an identifier, because there
 * is no parameter to supply one in.
 */
export async function resetPasswordAction(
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

  // Establish whether a recovery session is actually present before asking the
  // user to type a new password. Without this check the form would render, the
  // user would choose a password, and only then be told the link was invalid.
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { formError: toUserMessage("no_recovery_session", "reset_password") };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });

  if (error) {
    const kind = classifyAuthError(error);

    // The password itself is never logged — not even truncated. `kind` is
    // sufficient to diagnose, and the values are the sensitive half.
    console.warn("[auth] password reset failed", { kind });

    return { formError: toUserMessage(kind, "reset_password") };
  }

  return { success: true };
}

/**
 * The origin to build the recovery link from.
 *
 * `NEXT_PUBLIC_APP_URL` is a public variable by design, so reading it here
 * exposes nothing. It is declared rather than derived from the request host so the
 * link Supabase emails is built from configuration an operator controls, not from
 * whatever `Host` header a caller sent — a header-derived origin is how a reset
 * link ends up pointing at an attacker's domain.
 */
function getAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  return "http://localhost:3000";
}
