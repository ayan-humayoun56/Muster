import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabasePublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client bound to the signed-in user's session, for Server Components,
 * Server Actions and Route Handlers.
 *
 * The client carries the *user's own* access token, so every query it issues is
 * evaluated by the same Row Level Security policies that would apply to a direct
 * request from the browser. This is the only client the application uses for
 * business data.
 *
 * There is deliberately no service-role client in this codebase yet. Nothing in
 * this step requires one, and a client that bypasses RLS is a liability that
 * should be added at the moment a specific server-side job needs it, in one
 * reviewed place, rather than available everywhere by default. When one is
 * needed it must be a separate `server-only` module, must never be reachable from
 * a client bundle, and must never be used to answer a user request.
 *
 * A new client is created per call. Sharing one across requests would leak one
 * user's session into another's render.
 */
export async function createSupabaseServerClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components are read-only: Next throws when a cookie is written
          // from a render pass. Refreshing a token here is not a failure — the
          // proxy already refreshes the session and writes the rotated cookies
          // onto the outgoing response, so the new values are persisted. Swallow
          // the error rather than failing an otherwise valid render.
        }
      },
    },
  });
}

/**
 * Read the authenticated user for the current request.
 *
 * `getUser()` rather than `getSession()` on purpose. `getSession()` returns
 * whatever is in the cookie without contacting Supabase, so a stale or forged
 * cookie would look authenticated. `getUser()` revalidates the token against the
 * auth server, which is what makes "who is this" an answer the server can trust.
 *
 * Returns `null` for an anonymous visitor rather than throwing, because "not
 * signed in" is a normal state that the shell handles explicitly.
 */
export async function getAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    // An invalid or expired token is indistinguishable from being signed out as
    // far as the caller is concerned, and the reason is not the user's business.
    return null;
  }

  return data.user;
}
