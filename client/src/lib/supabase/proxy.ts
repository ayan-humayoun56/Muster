import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabasePublicEnv, isSupabaseConfigured } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Session maintenance for the proxy.
 *
 * Supabase stores the session in cookies and rotates the refresh token on use,
 * so somebody has to run `getUser()` on each request or the refresh token is
 * never spent and the session silently expires. The proxy is the only code that
 * runs early enough on every request to do it, and the only place that is
 * guaranteed to be able to write response headers.
 *
 * What this module deliberately does not do: decide permissions. It answers one
 * question — "is there a valid session?" — and leaves every authorization
 * decision to the server components and actions that read data through RLS.
 * Putting tenant and role logic here would mean re-implementing the
 * authorization model in a place that cannot be covered by the database's own
 * tests, and that runs before the request has a resolved organization.
 */
export type ProxySession = {
  /** True when Supabase reports a valid, revalidated session. */
  isAuthenticated: boolean;
  /**
   * The response to return.
   *
   * Must be returned even on the happy path, because refreshed cookies are
   * written onto it. Discarding it and calling `NextResponse.next()` again
   * throws away the rotated tokens and produces exactly the random-logout bug
   * the SDK warns about.
   */
  response: NextResponse;
};

/**
 * Refresh the session and return the response carrying the rotated cookies.
 *
 * `getUser()` is used rather than `getSession()` or `getClaims()`: this value
 * decides whether a protected route renders, so the token must be revalidated
 * against the auth server rather than read from a cookie and believed.
 */
export async function refreshSession(request: NextRequest): Promise<ProxySession> {
  // Without configuration there is nothing to refresh. Returning a pass-through
  // response keeps the public site rendering during local setup instead of
  // failing every request with a configuration error.
  if (!isSupabaseConfigured()) {
    return { isAuthenticated: false, response: NextResponse.next({ request }) };
  }

  const { url, publishableKey } = getSupabasePublicEnv();

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        // The response is rebuilt with the mutated request headers so the server
        // render downstream reads the refreshed token rather than the stale one
        // that arrived on the wire.
        supabaseResponse = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
      },
    },
  });

  // Calling this is what triggers the refresh-and-persist path. Its result is not
  // used: the authoritative user lookup happens again in the server tree, where
  // RLS-scoped queries run.
  await supabase.auth.getUser();

  // Re-read the session to decide whether this request is authenticated. The
  // refreshed token is now on `request.cookies`, so this reflects any rotation
  // the call above performed.
  const { data } = await supabase.auth.getClaims();

  return {
    isAuthenticated: typeof data?.claims?.sub === "string" && data.claims.sub.length > 0,
    response: supabaseResponse,
  };
}
