import { createBrowserClient } from "@supabase/ssr";

import { getSupabasePublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client for the browser.
 *
 * Used for the authentication interactions that must originate from the user's
 * own device — signing in, requesting a password reset, and completing a
 * password reset against a recovery session. Those calls need the URL fragment
 * containing the recovery token, which only the browser holds.
 *
 * Ordinary application data is *not* read through this client. The browser never
 * queries business tables directly: the shell renders on the server, and the
 * server reads with the user's own session so Row Level Security applies. This
 * keeps the frontend a presentation layer and prevents a second, less
 * auditable data path from appearing.
 *
 * `isSingleton` makes the SDK reuse one client across calls in a single page
 * load, which is what keeps auth event listeners (token refresh, sign-out) from
 * being registered more than once.
 */
export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getSupabasePublicEnv();

  return createBrowserClient<Database>(url, publishableKey, {
    isSingleton: true,
  });
}

let browserClient: ReturnType<typeof createSupabaseBrowserClient> | null = null;

/**
 * Shared browser client instance.
 *
 * The module-level cache mirrors the SDK's own singleton behaviour and keeps
 * React strict-mode double-invocation from creating two clients.
 */
export function getSupabaseBrowserClient() {
  browserClient ??= createSupabaseBrowserClient();
  return browserClient;
}
