import { NextResponse, type NextRequest } from "next/server";

import {
  AUTH_ROUTES,
  DEFAULT_AUTHENTICATED_ROUTE,
  isAuthPath,
  requiresSession,
} from "@/config/routes";
import { refreshSession } from "@/lib/supabase/proxy";

/**
 * Request-level authentication gate.
 *
 * Named `proxy` rather than `middleware`: Next.js 16 renamed the convention, and
 * this file runs in the Node.js runtime rather than the edge runtime.
 *
 * Scope is deliberately narrow. It refreshes the session so tokens rotate, and
 * it stops an unauthenticated request from rendering a protected route at all —
 * which avoids a redirect flash and keeps protected data from being streamed
 * before the guard runs. It does not resolve organizations, roles or
 * permissions: those need RLS-scoped database reads, so they live in the server
 * tree where they can be tested against the same policies that protect the data.
 *
 * The export is the named `proxy` function, which the runtime resolves first.
 * The documentation is explicit that a proxy file must export a single proxy
 * function — either as `default` or as `proxy`, not both — so only one is
 * exported here.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const { isAuthenticated, response } = await refreshSession(request);

  if (requiresSession(pathname) && !isAuthenticated) {
    // The original destination is carried across so a deep link survives the
    // sign-in detour. `redirectTo` is not trusted for anything except display:
    // the auth action re-validates it before redirecting.
    const target = new URL(AUTH_ROUTES.login, request.url);
    target.searchParams.set("redirectTo", `${pathname}${search}`);

    const redirect = NextResponse.redirect(target);
    // Cookies set during refresh must survive the redirect, or the rotated
    // refresh token is lost and the next request looks signed out.
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    return redirect;
  }

  // Someone already signed in has no use for the sign-in or reset screens. This
  // is the one place the proxy writes a path of its own choosing, so it uses the
  // constant rather than a request value.
  if (isAuthPath(pathname) && isAuthenticated && !isTokenLinkPath(pathname)) {
    return NextResponse.redirect(new URL(DEFAULT_AUTHENTICATED_ROUTE, request.url));
  }

  return response;
}

/**
 * Whether a path is reached from an emailed token link.
 *
 * Both the invitation and the recovery link establish a session *before* the
 * recipient has chosen a password, so the usual "already authenticated, go to the
 * app" redirect would eject them from the very screen the link exists to reach.
 *
 * `/activate-account/link` is the token-consuming endpoint and needs the exemption
 * for a second reason: it establishes the session itself, and the redirect it
 * performs lands on `/activate-account` with cookies already written. Bouncing
 * either of them would break activation for a new organization member, and would
 * send the organization's first administrator to a dashboard their account cannot
 * yet render.
 *
 * Both are listed explicitly rather than matched by a prefix, so a future auth
 * route that *should* bounce an authenticated visitor still does.
 */
function isTokenLinkPath(pathname: string): boolean {
  return (
    pathname === AUTH_ROUTES.resetPassword ||
    pathname === AUTH_ROUTES.activateAccount ||
    pathname === AUTH_ROUTES.activationLink
  );
}
/**
 * Skip static assets.
 *
 * The proxy would otherwise run Supabase session logic on every image, font and
 * stylesheet request. Excluding non-route paths keeps token rotation on
 * navigations and server renders, where it matters, and off the asset path,
 * where it is pure overhead.
 */
export const config = {
  matcher: [
    /*
     * Every path except:
     *  - _next/static   build output
     *  - _next/image    the image optimiser
     *  - favicon.ico
     *  - public files with a dot in the name (logo.svg, robots.txt, …)
     *  - image and media extensions, whatever their directory
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|ttf|css|js|map|txt|xml|webmanifest)$).*)",
  ],
};
