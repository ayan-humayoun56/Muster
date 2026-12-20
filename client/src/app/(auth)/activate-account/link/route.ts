import { NextResponse, type NextRequest } from "next/server";

import { AUTH_ROUTES } from "@/config/routes";
import { parseActivationLink } from "@/features/auth/lib/activation";
import { appUrl } from "@/lib/app-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Exchange an emailed activation token for a session.
 *
 * ## What this does
 *
 * A Route Handler, reached by the link in an organization's invitation. It reads
 * the one-time `token_hash` and its token type, exchanges them with the auth
 * server for a real session, and redirects to the activation screen — which then
 * finds that session in its cookies and renders the password form.
 *
 * ## Why a Route Handler and not the page
 *
 * The exchange writes cookies, and Next only permits that from a Server Function or
 * a Route Handler; a Server Component that tries throws. A render is also the wrong
 * place to establish somebody's session, because a render is supposed to be
 * repeatable and this is a one-time credential redemption. So the exchange happens
 * in a handler, and the page is reached only once a session exists.
 *
 * Doing it server-side is also what keeps the token out of the browser. The
 * alternative — the implicit flow, where the token arrives in a URL fragment — has to
 * ship the token to client JavaScript, because a fragment is never sent to the
 * server. That is the mechanism the recovery screen uses and the reason that screen
 * is a client component; an invitation link can avoid it, and this does.
 *
 * ## Nothing here is logged
 *
 * `token_hash` is a credential: whoever holds it can activate the account it belongs
 * to. A log line, an analytics event or an error report containing the query string
 * would turn a routine activation into a reusable credential. Failures are reported
 * by classification only, which is the same discipline the password reset action uses
 * for the values it refuses to print.
 *
 * ## What this deliberately does not do
 *
 * It does not decide who may be invited, and it does not grant a membership. Both
 * belong to the provisioning path, which is where a privileged client is held. All
 * this does is convert a token that was already issued into a session — the same
 * trust decision the auth server makes on every sign-in.
 */
export async function GET(request: NextRequest) {
  const link = parseActivationLink(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );

  if (!link.ok) {
    return redirectToScreen("token", link.reason);
  }

  const supabase = await createSupabaseServerClient();

  // The cookies written by this call — the access token, the refresh token and the
  // verifier — are applied to the redirect response below. `createSupabaseServerClient`
  // already wraps the write in a try/catch for Server Components, where it is
  // expected to throw; in a Route Handler the write succeeds, which is the point.
  const { error } = await supabase.auth.verifyOtp({
    token_hash: link.tokenHash,
    type: link.type,
  });

  if (error) {
    // Classification only. No token, no email address, no user id.
    console.warn("[auth] activation token rejected", { code: error.code ?? "no code" });
    return redirectToScreen("expired");
  }

  return redirectToScreen("session");
}

/**
 * Where a given outcome sends the reader.
 *
 * Carried as a query parameter rather than decided here, because phrasing a
 * user-facing message is the page's job and this handler's job is only to answer
 * whether a session now exists. Three states, all distinct to the reader:
 *
 *  - `session` — the exchange worked.
 *  - `token` — no usable token arrived, so either the link was not built by this
 *    application's template or the URL was truncated. Detail says which.
 *  - `expired` — the token was presented and the auth server refused it. That is
 *    the spent-or-tampered case, and the only one whose remedy is a new link.
 *
 * The origin comes from `appUrl()` in `@/lib/app-origin`, which reads configuration
 * and never the `Host` header, so a forged header cannot aim the redirect at another
 * site — which here would be aimed at somebody whose session cookie was just
 * written.
 */
function redirectToScreen(state: ActivationScreenState, detail?: ActivationTokenDetail) {
  const target = appUrl(AUTH_ROUTES.activateAccount);

  target.searchParams.set("state", state);
  if (detail) target.searchParams.set("detail", detail);

  return NextResponse.redirect(target);
}

type ActivationScreenState = "session" | "token" | "expired";
type ActivationTokenDetail = "missing" | "invalid";
