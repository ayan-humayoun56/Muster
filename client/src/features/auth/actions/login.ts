"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AUTH_ROUTES } from "@/config/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ORGANIZATION_COOKIE } from "@/features/session/lib/cookie-name";
import { classifyAuthError, toUserMessage } from "../lib/errors";
import { type AuthActionState, loginSchema, toActionError } from "../lib/schemas";
import { sanitizeRedirectTarget } from "@/config/redirect";

/**
 * Sign in with email and password.
 *
 * A Server Action rather than a browser-side call so the session cookies are
 * written by the same request that authenticates. A browser-side
 * `signInWithPassword` works, but then the Set-Cookie arrives on a response the
 * server render already missed, which produces a redirect that renders the
 * signed-out state before the cookie is visible — a visible flash on every login.
 *
 * ## What this action deliberately does not do
 *
 * It does not look up the organization, the employee record or the role. Those are
 * resolved on the next request by `resolveAppContext`, through the user's own
 * session, with Row Level Security deciding what is visible. Reading a
 * membership here would mean repeating that logic against a different query path
 * and create a second place for tenant rules to live.
 */
export async function loginAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  // Validated again on the server. The client copy in the form is a courtesy and
  // is not a control.
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    redirectTo: formData.get("redirectTo") ?? undefined,
  });

  if (!parsed.success) {
    return toActionError(parsed.error);
  }

  const { email, password, redirectTo } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const kind = classifyAuthError(error);

    // The technical detail goes to the log, never to the user. The email is
    // hashed out of the log line for the same reason: a log is a place a password
    // reset should not become an employee directory.
    console.warn("[auth] sign-in failed", { kind, email: maskEmail(email) });

    return {
      formError: toUserMessage(kind, "login"),
      // Field errors only where they help. A credential failure is not attributed
      // to a field, because saying "this password is wrong" confirms the account
      // exists.
      errors: {},
    };
  }

  // The organization preference is scoped to the account that just signed in.
  // Carrying it across would let a shared machine land the next user in someone
  // else's tenant, and RLS would then refuse every query.
  await clearOrganizationPreference();

  redirect(sanitizeRedirectTarget(redirectTo));
}

/** Sign out. */
export async function logoutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  await clearOrganizationPreference();
  redirect(AUTH_ROUTES.login);
}

/**
 * Drop the organization preference.
 *
 * Best-effort. A failure to delete a cookie must not prevent signing out — the
 * session is already gone by this point, and failing the logout would leave a
 * signed-out user staring at an error instead of the login screen.
 */
async function clearOrganizationPreference(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(ORGANIZATION_COOKIE);
  } catch {
    // Not being able to clear a preference is harmless: the value is only ever
    // used to order memberships the database has confirmed for the current user,
    // so a stale value resolves to no match and falls back safely.
  }
}

/**
 * Reduce an email address to something safe to write to a log.
 *
 * Keeps the domain — enough to tell a DNS or configuration problem from an
 * authentication one — and drops the local part, which is the identifying half.
 */
function maskEmail(email: string): string {
  const atIndex = email.lastIndexOf("@");
  if (atIndex <= 0) return "[redacted]";
  return `***@${email.slice(atIndex + 1)}`;
}
