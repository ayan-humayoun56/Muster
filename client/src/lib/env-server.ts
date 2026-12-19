import "server-only";

import { z } from "zod";

/**
 * Server-only Supabase credentials.
 *
 * ## Why this is a separate module and not a field on `lib/env.ts`
 *
 * `lib/env.ts` reads `NEXT_PUBLIC_*` variables and is imported by client
 * components. Adding the secret key to that schema would not merely be untidy — it
 * would be a leak waiting for one careless import, because the schema is the only
 * thing standing between a server variable and a value bundled into browser
 * JavaScript. A separate `server-only` module means reaching the secret from the
 * browser is not a style violation but a build failure: Turbopack refuses to
 * compile a client component that imports this file.
 *
 * `import "server-only"` is therefore load-bearing, not decoration. Without it,
 * nothing stops the next person from importing `getSupabaseServerEnv` into a
 * client component and shipping the key to every visitor.
 *
 * ## What the secret key is and why it exists here at all
 *
 * The Supabase secret key (historically `service_role`) bypasses Row Level
 * Security. That is precisely why it must never answer a user request: RLS is the
 * control that stops one tenant reading another, and a key that ignores it turns
 * every query into a potential cross-tenant read.
 *
 * Self-service organization onboarding is the one flow that cannot be expressed
 * under RLS, and the reason is structural rather than a limitation of effort. To
 * create a tenant a caller must, in order:
 *
 *  - insert into `organizations`, which has **no INSERT policy** — deliberately,
 *    because at the moment an organization exists nobody is a member of it, so
 *    there is no predicate that could mean "the creator";
 *  - insert into `organization_members` for *themselves*, which the policy
 *    forbids twice over: `private.is_org_admin(organization_id)` is false for
 *    somebody who is not yet a member, and `user_id <> auth.uid()` explicitly
 *    refuses a self-insert;
 *  - insert into `user_profiles`, which likewise has no INSERT policy.
 *
 * The checks are not bugs. Each one is the tenant-isolation boundary, and the last
 * two close the self-escalation hole where any user grants themselves
 * `ORGANIZATION_ADMIN`. Onboarding is simply the one legitimate operation that
 * happens *before* the caller holds any of the authority those policies test for,
 * so it cannot be performed as the caller and must be performed as the server.
 *
 * The scope of that privilege is kept as small as it can be: a single RPC
 * (`provision_organization_with_owner`) that performs exactly the four inserts the
 * flow needs, in one transaction, callable only by `service_role`. It is not a
 * general-purpose bypass — see the migration for the revoke/grant that enforces
 * that at the database level rather than by convention.
 */
const supabaseServerEnvSchema = z.object({
  /**
   * The project URL.
   *
   * The same value as `NEXT_PUBLIC_SUPABASE_URL`, read again from the server
   * environment rather than imported from `lib/env.ts`. The alternative — importing
   * the public one — would make the privileged client depend on a module whose
   * contract is "safe for the browser", which is the wrong contract to build a
   * credential-holding client on. It is not a secret, so reading it twice is not a
   * duplication risk; mixing the two modules in one client is.
   */
  url: z.url(),

  /**
   * The secret (service-role) key. Bypasses RLS.
   *
   * Validated for presence and shape only. There is no way to test it locally, and
   * a wrong key fails at the first request with an opaque 401 — the schema's job is
   * to turn "not configured" into a clear message at the boundary rather than to
   * vouch for the value.
   */
  secretKey: z.string().min(20, "must look like a Supabase secret key"),
});

export type SupabaseServerEnv = z.infer<typeof supabaseServerEnvSchema>;

/**
 * Raised when the privileged server credentials are missing or malformed.
 *
 * A distinct type, and deliberately not the same error as
 * `EnvironmentConfigurationError`. The two mean different things to whoever is
 * deploying: one is "this build has no public Supabase configuration at all", the
 * other is "onboarding is switched off because the secret key is absent". Sharing a
 * type would collapse them into one message and send an operator to look in the
 * wrong place.
 */
export class ServerCredentialsConfigurationError extends Error {
  constructor(readonly issues: string[]) {
    super(
      "The onboarding service is not configured. Set SUPABASE_SECRET_KEY on the " +
        "server. See client/.env.example.",
    );
    this.name = "ServerCredentialsConfigurationError";
  }
}

/**
 * Read the server-only Supabase credentials.
 *
 * Throws {@link ServerCredentialsConfigurationError} when they are absent. It is
 * called from exactly one place — the privileged client — and the callers that can
 * reach that client are the two onboarding actions, both of which translate the
 * failure into a form-level message rather than surfacing it. So a missing key
 * produces "we could not finish setting up your organization", not a stack trace,
 * and the operator finds the real cause in the server log.
 *
 * ## The `isOnboardingConfigured` check that must guard every call
 *
 * The secret key is genuinely optional in most deployments: a developer running
 * the app without onboarding, or a build that has not been given the credential,
 * should still be able to sign in, read the dashboard and manage an existing
 * organization. Requiring it globally would make the whole application depend on a
 * credential that only one feature needs.
 *
 * That is why {@link isOnboardingConfigured} exists and why the onboarding actions
 * check it *before* doing any work. A missing credential is a configuration state
 * to render honestly, not an exception to crash on — and it must be reported as
 * "not available in this deployment" rather than as a validation error, so nobody
 * thinks they mistyped their organization name.
 */
export function getSupabaseServerEnv(): SupabaseServerEnv {
  const result = supabaseServerEnvSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    secretKey: process.env.SUPABASE_SECRET_KEY,
  });

  if (!result.success) {
    throw new ServerCredentialsConfigurationError(
      result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`),
    );
  }

  return result.data;
}

/**
 * Whether self-service onboarding can run in this deployment, without throwing.
 *
 * The check every onboarding entry point performs first. See the note on
 * {@link getSupabaseServerEnv} for why a missing credential is a state to render
 * rather than a failure to propagate.
 */
export function isOnboardingConfigured(): boolean {
  return supabaseServerEnvSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    secretKey: process.env.SUPABASE_SECRET_KEY,
  }).success;
}
