import { MIN_PASSWORD_LENGTH } from "./schemas";

/**
 * Auth error classification.
 *
 * Two rules, both security-relevant.
 *
 * ## Never show the user a raw Supabase error
 *
 * An error string from the auth server can carry internal detail — a user id, an
 * email address, whether an account exists. `AuthError.message` is written for
 * developers. Everything shown to a user goes through `toUserMessage`.
 *
 * ## Never confirm whether an account exists
 *
 * Sign-in and password-reset both need the same wording whether or not the
 * address is registered. "Invalid email or password" must not become "no account
 * with that email", because the difference turns the sign-in form into a way to
 * enumerate staff, and the reset form into a way to confirm which addresses
 * belong to an organization. This is why the reset success message is generic
 * even though the server behaves differently in each case.
 */

/** The kinds of failure the auth screens distinguish. */
export type AuthErrorKind =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "rate_limited"
  | "weak_password"
  | "same_password"
  | "session_expired"
  | "no_recovery_session"
  | "network"
  | "unknown";

/**
 * Map a Supabase auth error to a kind.
 *
 * Matching is on the error *code* where Supabase supplies one, because messages are
 * not a stable interface. The `message` fallbacks exist for errors that arrive with no
 * code, which does happen for network and rate-limit responses.
 *
 * ## Order is load-bearing
 *
 * The checks run most-specific first and the broad `status === 400` catch-all
 * **last**. That ordering is not stylistic.
 *
 * `400` is what the auth server returns for a great many distinct problems, so a
 * blanket 400 check placed early swallows everything after it. It did exactly that:
 * `email_not_confirmed` arrives with status 400, so the catch-all claimed it first and
 * the branch below was unreachable — the user was told their credentials were not
 * recognised when the actual problem was an unclicked confirmation email, and no
 * amount of retyping would ever fix it.
 *
 * The catch-all is kept, because Supabase does return a bare 400 with a message that
 * matches nothing else, and "invalid credentials" is the safest generic reading of a
 * rejected sign-in. It must simply be the last thing tried.
 */
export function classifyAuthError(error: unknown): AuthErrorKind {
  if (!isAuthApiError(error)) return "unknown";

  const code = error.code ?? "";
  const status = error.status ?? 0;
  const message = error.message.toLowerCase();

  // --- Specific, actionable failures first ---------------------------------

  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "email_not_confirmed";
  }

  if (status === 429 || code === "over_request_rate_limit" || message.includes("rate limit")) {
    return "rate_limited";
  }

  if (code === "weak_password" || message.includes("password should be")) {
    return "weak_password";
  }

  if (code === "same_password" || message.includes("should be different")) {
    return "same_password";
  }

  // Session and token failures.
  //
  // `status === 401` is checked directly, and "jwt" and "expired" are matched as
  // words, because an expired session is the most common failure on this screen and
  // none of the other branches catch it. Relying on the substring alone let "JWT
  // expired" fall through to `unknown`, which told the user to "try again" — the one
  // thing that cannot help, because the cookie is dead and retrying resubmits the
  // same dead token.
  if (
    code === "otp_expired" ||
    code === "access_denied" ||
    status === 401 ||
    message.includes("token") ||
    message.includes("session") ||
    message.includes("jwt") ||
    message.includes("expired")
  ) {
    return "session_expired";
  }

  if (message.includes("fetch failed") || message.includes("network")) {
    return "network";
  }

  // --- Catch-all last ------------------------------------------------------

  // One bucket for "no such user" and "wrong password" so the two cannot be told
  // apart from the response.
  if (
    code === "invalid_credentials" ||
    status === 400 ||
    message.includes("invalid login credentials")
  ) {
    return "invalid_credentials";
  }

  return "unknown";
}

/**
 * The message shown for a failure.
 *
 * Phrased for the person reading it: what happened, and what they can do next.
 * No internal identifiers, no stack detail, and no distinction between outcomes
 * that would help someone probing the form.
 */
export function toUserMessage(kind: AuthErrorKind, context: AuthActionKind): string {
  switch (kind) {
    case "invalid_credentials":
      // Deliberately ambiguous about which half was wrong.
      return "That email address and password combination was not recognised.";

    case "email_not_confirmed":
      return "This email address has not been confirmed yet. Check your inbox for the confirmation message, or ask your organization administrator to resend it.";

    case "rate_limited":
      return "Too many attempts. Wait a few minutes before trying again.";

    case "weak_password":
      return `Choose a stronger password: at least ${MIN_PASSWORD_LENGTH} characters, with an uppercase letter, a lowercase letter and a number.`;

    case "same_password":
      return "Choose a password you have not used here before.";

    case "session_expired":
      return context === "reset_password"
        ? "This password reset link is no longer valid. Request a new one."
        : "Your session has expired. Sign in again to continue.";

    case "no_recovery_session":
      return "Open this page from the link in your password reset email. The link is what authorises the change.";

    case "network":
      return "Muster could not reach the authentication service. Check your connection and try again.";

    case "unknown":
      return "Something went wrong. Try again, and contact your administrator if it keeps happening.";
  }
}

/** Which form produced the error. Only affects one message. */
export type AuthActionKind = "login" | "forgot_password" | "reset_password";

/**
 * Type guard for a Supabase `AuthError`.
 *
 * The SDK is versioned and its error classes are not part of a stable public
 * contract, so this narrows structurally rather than with `instanceof`. Checking
 * the shape rather than the class also means a plain `{ code, message }` thrown by
 * a fetch wrapper is classified instead of falling through to "unknown".
 */
function isAuthApiError(error: unknown): error is {
  message: string;
  code?: string;
  status?: number;
} {
  return (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof (error as { message: unknown }).message === "string"
  );
}
