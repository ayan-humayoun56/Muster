import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseServerEnv } from "@/lib/env-server";
import type { Database } from "@/types/database";

/**
 * The privileged Supabase client, for the onboarding flow only.
 *
 * ## Read this before adding a second call site
 *
 * This client carries the secret key and therefore **bypasses Row Level Security**.
 * Every policy in migration 012 is suspended for any request it makes. It is
 * consequently the single most dangerous object in the application, and the reason
 * it lives in its own module is that its blast radius has to be visible in the
 * import graph: a reviewer can grep for this file and enumerate every place in the
 * codebase that runs without a tenant boundary.
 *
 * The rules that keep it from becoming a bypass:
 *
 *  1. **Only onboarding, only through a fixed set of operations.** The data path is
 *     {@link provisionOrganizationWithOwner}, which calls a single `SECURITY
 *     DEFINER` function performing a fixed set of inserts. The identity path is
 *     {@link createOnboardingIdentity} and its compensation
 *     {@link deleteOnboardingIdentity}. There is no exported `from()`, no query
 *     builder and no way for a caller to reach an arbitrary table with it. A
 *     generic `getAdminClient()` handing out the raw client would make every future
 *     use a judgement call, and the default answer to "just query it directly"
 *     would be wrong.
 *  2. **Never used to answer a user's own request.** It creates an identity and a
 *     tenant during onboarding, and does nothing else. Reading or writing anything
 *     on behalf of an already-authenticated user goes through
 *     `createSupabaseServerClient`, so RLS applies as normal. The distinction is
 *     the whole point: onboarding happens *before* the caller can hold any
 *     authority, every other operation happens *after*.
 *  3. **`server-only`.** Importing this from a client component fails the build.
 *  4. **No input reaches SQL.** Everything is a typed parameter to one stored
 *     function, and the function re-validates. There is no string interpolation
 *     anywhere on this path, and no way to add some.
 *
 * ## Why not a Supabase Edge Function
 *
 * An edge function would be a defensible alternative — it keeps the secret away
 * from the Next.js server entirely, which is a real advantage. It was not chosen
 * because Muster is a deliberate modular monolith: onboarding is one operation in
 * the product's lifecycle, not a service, and adding a deployed function plus its
 * shared-types contract for a single RPC is more moving parts than the problem
 * needs. The trade-off is recorded in `docs/auth.md` §2b so the decision can be
 * revisited if onboarding ever grows a second privileged operation or a
 * public-facing rate limit that has to be shared across instances.
 */
export interface OrganizationProvisionRequest {
  /**
   * The auth identity that was just created for the owner.
   *
   * Supplied by the caller because the auth server, not the database, mints user
   * ids — the provisioning function cannot look one up.
   */
  ownerUserId: string;
  organizationName: string;
  organizationSlug: string;
  /** IANA timezone, e.g. `Asia/Karachi`. Defaults are applied by the schema. */
  timezone: string;
  /**
   * The owner's name as it should appear in the shell and the audit trail.
   *
   * `user_profiles.full_name` is a single column — the schema has no first/last
   * split — so the onboarding form collects both and joins them here. See
   * `docs/employees.md` for why the form asks for two fields and the row stores one.
   */
  ownerFullName: string;
}

export interface OrganizationProvisionResult {
  organizationId: string;
  slug: string;
  name: string;
}

/**
 * The failure modes a caller can act on differently.
 *
 * Modelled as a discriminated union rather than thrown, because each case needs a
 * different user-facing message and only one of them is an error the user can fix
 * by typing something else. Everything collapsed into a thrown `Error` would be
 * turned into one generic message, and the slug case in particular needs to say
 * "that URL is taken" — which is safe to say plainly, because a slug is public and
 * anybody could have discovered it.
 *
 * The union is the vocabulary for "onboarding did not complete", which spans two
 * systems, so the cases do not all originate in the same place:
 *
 *  - `email_in_use` comes from the **auth** step, before this module is reached.
 *    The database cannot raise it: by the time provisioning runs, the identity
 *    already exists or the call never got this far.
 *  - `slug_taken` and `database_error` come from the **RPC** below.
 *  - `not_configured` is a deployment state, reported before any work is attempted.
 */
export type ProvisionFailure =
  /** The slug is already claimed by another organization. */
  | { kind: "slug_taken" }
  /**
   * The email address is already registered with Muster.
   *
   * Held as its own case so the action can answer *neutrally* rather than repeating
   * it. See the note on `email_in_use` in the onboarding action: revealing this
   * would turn a public signup form into an account-enumeration oracle.
   */
  | { kind: "email_in_use" }
  /** The organization or profile insert failed for a reason the caller cannot fix. */
  | { kind: "database_error"; detail: string }
  /** The credentials are missing or wrong. A deployment problem, not a user problem. */
  | { kind: "not_configured" };

export type ProvisionOutcome =
  | { ok: true; organization: OrganizationProvisionResult }
  | { ok: false; failure: ProvisionFailure };

/**
 * Create a tenant and its first administrator in one transaction.
 *
 * ## What is atomic
 *
 * The four inserts — organization, profile, membership, and the two audit rows —
 * either all happen or none do. This matters more than it sounds: without the
 * transaction, a failure partway through leaves a tenant that exists with no owner
 * (unreachable, permanently, because nobody can log in to administer it) or an
 * owner with a membership pointing at an organization that was rolled back. Neither
 * is detectable by the user and neither is repairable from the interface.
 *
 * So the *database* work is transactional, and the only thing outside it is the
 * auth identity, which the database cannot own. That one is compensated for by the
 * caller: if this function fails, the caller deletes the auth user it just created.
 * The residue of a total failure is therefore "an auth user that was never granted
 * access to anything", which is inert — the person can sign in, resolve no
 * membership, and be told to try again, and the same address can be retried.
 *
 * ## Ordering inside the transaction
 *
 * Organization first, because both the profile-free membership and the audit rows
 * reference it. Membership second, and marked `ACTIVE` rather than `INVITED`:
 * the owner is not a guest being admitted, they are the reason the organization
 * exists, and an `INVITED` owner would land on the account screen and be told to
 * wait for somebody to activate an account that already works.
 */
export async function provisionOrganizationWithOwner(
  request: OrganizationProvisionRequest,
): Promise<ProvisionOutcome> {
  const supabase = getAdminClient();
  if (!supabase) return { ok: false, failure: { kind: "not_configured" } };

  const { data, error } = await supabase.rpc("provision_organization_with_owner", {
    p_owner_user_id: request.ownerUserId,
    p_organization_name: request.organizationName,
    p_organization_slug: request.organizationSlug,
    p_timezone: request.timezone,
    p_owner_full_name: request.ownerFullName,
  });

  if (error) {
    return { ok: false, failure: mapRpcFailure(error) };
  }

  // A function returning `returns table (...)` arrives as a single-row array over
  // PostgREST, not as an object. An empty result means the call reached something
  // that is not the function we wrote, and is treated as an internal failure rather
  // than a success with missing fields — that would render a success screen for an
  // organization that may not exist.
  const [row] = data ?? [];

  if (!row) {
    return {
      ok: false,
      failure: { kind: "database_error", detail: "provisioning returned no row" },
    };
  }

  return {
    ok: true,
    organization: {
      organizationId: row.organization_id,
      slug: row.slug,
      name: row.name,
    },
  };
}

/** The shape {@link getSupabaseServerEnv} resolves to, named locally to keep the call site short. */
type SupabaseEnvValues = { url: string; secretKey: string };

/**
 * Translate a database error into a case the caller can act on.
 *
 * Matching is on the SQLSTATE, which is the documented, stable part of a Postgres
 * error — not on the message text, which Supabase may reword between versions.
 *
 * `23505` is `unique_violation`, raised by either the organization slug index or
 * the `auth.users` email index. It is disambiguated by the constraint name the
 * database reports, because from this function the two are genuinely different
 * outcomes: a taken slug is a user-fixable mistake, whereas a taken email is not
 * something the user can resolve by choosing a different organization name.
 *
 * The function raises its own `P0001` with a prefixed message when it wants a
 * specific case reported, so the common paths arrive as a deliberate signal rather
 * than as a constraint the caller has to guess the meaning of.
 */
function mapRpcFailure(error: { code?: string; message: string; details?: string | null }) {
  const details = error.details ?? "";
  const message = error.message ?? "";

  if (message.includes("muster:slug_taken")) {
    return { kind: "slug_taken" } as const;
  }
  if (error.code === "23505") {
    // The slug index is the only unique constraint on `organizations` a caller can
    // influence, so a unique violation naming it is the taken-slug case arriving
    // without the function's own pre-check signal — which is exactly what happens
    // when two people submit the same slug in the same moment and the pre-checks
    // both passed.
    if (details.includes("organizations_slug_key")) {
      return { kind: "slug_taken" } as const;
    }
  }

  return { kind: "database_error", detail: error.code ?? "unknown" } as const;
}

/* ---------------------------------------------------------------------------
 * Identity
 *
 * Creating the owner's auth identity needs the secret key too, and for the same
 * reason as the data path: the public sign-up endpoint is disabled, deliberately, so
 * that the publishable key — which ships to every browser — cannot be used to
 * create identities from anywhere. Turning it back on would reopen account creation
 * for anyone willing to curl the auth server, and those accounts would exist with no
 * organization and no path to one.
 * ------------------------------------------------------------------------- */

/**
 * What the caller may choose about the identity it creates.
 *
 * Deliberately a small, closed set rather than a pass-through of `UserAttributes`.
 * The privileged client can set `role`, `email_confirm`, `phone_confirm` and
 * `user_metadata` on a user; on an onboarding identity none of those are the
 * caller's business. A free-form parameter object would let a future edit grant
 * itself `app_metadata.role = service_role`, so the options are enumerated and the
 * interesting decisions are hard-coded below.
 */
export interface OnboardingIdentityRequest {
  email: string;
  password: string;
  /**
   * The owner's name.
   *
   * Written to `raw_user_meta_data` as well as to `user_profiles` by the
   * provisioning function. Duplicated on purpose: GoTrue's own confirmation and
   * password-reset emails read `raw_user_meta_data` to personalise their copy, and
   * a user who triggers a reset from a stranded state would otherwise be greeted as
   * an anonymous account holder.
   */
  fullName: string;
}

/** The identity created, or why it could not be. */
export type IdentityOutcome =
  | { ok: true; userId: string }
  | { ok: false; failure: ProvisionFailure };

/**
 * Create the owner's auth identity.
 *
 * ## Why the identity is confirmed here and nobody is sent an email
 *
 * `email_confirm: true` — the account is usable the moment it exists. This is a
 * deliberate decision rather than a shortcut, and the alternatives were weighed:
 *
 *  - **Requiring email verification** is the more conventional choice, and it does
 *    prove the person controls the address. It was rejected for this flow because it
 *    makes onboarding depend on the deployment's mail configuration being correct.
 *    A hosted project with default SMTP sends a handful of messages an hour and
 *    then silently stops; the new owner would be left holding an organization whose
 *    only administrator cannot sign in, and the recovery path — "reset your
 *    password" — is a worse experience than never needing it. Depending on a
 *    third-party mail provider for the product's *first* user journey is the wrong
 *    dependency to take.
 *  - The cost is that Muster does not prove ownership of the address at signup.
 *    The realistic abuse is claiming an organization's name and web address, and
 *    that is bounded rather than eliminated by the slug being unique and publicly
 *    visible, and by the create rate limit. It is not a way to reach another
 *    tenant's data: an identity with no membership resolves to no organization.
 *
 * The condition for revisiting this is in `docs/auth.md` §2b: once outbound mail
 * is configured and verified, the create call should pass `email_confirm: false`,
 * the owner should be sent a confirmation, and the success screen should switch to
 * the "check your email" state. The action already distinguishes the two outcomes
 * (`verified: false`), so that change is one value and one branch — which is why the
 * field exists rather than the branch being written later from scratch.
 */
export async function createOnboardingIdentity(
  request: OnboardingIdentityRequest,
): Promise<IdentityOutcome> {
  const admin = getAdminClient();
  if (!admin) return { ok: false, failure: { kind: "not_configured" } };

  const { data, error } = await admin.auth.admin.createUser({
    email: request.email,
    password: request.password,
    email_confirm: true,
    // `user_metadata` is user-writable in principle and is never trusted for
    // authorization. It is set here only so GoTrue's own emails can greet the
    // recipient by name.
    user_metadata: { full_name: request.fullName },
  });

  if (error) {
    return { ok: false, failure: mapIdentityFailure(error) };
  }

  if (!data.user) {
    return { ok: false, failure: { kind: "database_error", detail: "no user returned" } };
  }

  return { ok: true, userId: data.user.id };
}

/**
 * Remove an identity that was created but never became an organization owner.
 *
 * ## Why compensation is needed at all
 *
 * `organization_members.user_id` references `auth.users`, so the identity has to
 * exist before the database work starts — but the database work is the part that
 * can fail. Creating the user first and abandoning it on failure would leave an
 * identity holding no membership: it could sign in, resolve no organization, and be
 * shown the account screen. That is not a security problem, but it is a real person
 * whose signup silently did not work, and the address is now taken so a retry is
 * refused as "already registered".
 *
 * So the one thing outside the database transaction is undone explicitly. What is
 * left behind in the worst case is an identity that exists and can access nothing,
 * which is the least harmful residue available — and it is recoverable by the
 * person themselves through the ordinary sign-in and password-reset screens.
 *
 * ## A failure here is logged, never surfaced
 *
 * If the delete fails, the honest thing is to record it and carry on: the user is
 * already being told the signup did not complete, and an error thrown on top of that
 * would replace an accurate message with a stack trace. An orphaned identity with no
 * membership grants no access, so the security consequence of a failed delete is
 * nil; the consequence is an address that needs support to reuse, which is what the
 * log line is for.
 */
export async function deleteOnboardingIdentity(userId: string): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;

  const { error } = await admin.auth.admin.deleteUser(userId);

  if (error) {
    // The user id is included because it is the only way to find the orphan, and it
    // is not a credential — it grants no access on its own. No email address, which
    // is the sensitive half.
    console.error("[onboarding] could not remove the unused identity", {
      userId,
      reason: error.message,
    });
  }
}

/**
 * Whether the caller's address is already registered.
 *
 * Exists so the *action* can decide how to answer, not so the form can. The action
 * reports it neutrally — see the enumeration note there — and this is the only place
 * the raw fact is available.
 */
export function isEmailAlreadyRegistered(error: { message: string; code?: string }): boolean {
  const message = error.message.toLowerCase();
  return (
    message.includes("already been registered") ||
    message.includes("already registered") ||
    error.code === "email_exists"
  );
}

/** Map an auth-admin error onto the same failure vocabulary as the RPC. */
function mapIdentityFailure(error: { message: string; code?: string }) {
  if (isEmailAlreadyRegistered(error)) {
    return { kind: "email_in_use" } as const;
  }
  return { kind: "database_error", detail: error.code ?? "unknown" } as const;
}

/**
 * Build the privileged client, or `null` when the deployment has no secret key.
 *
 * Returning `null` rather than throwing is what lets {@link isOnboardingConfigured}
 * mean something: every exported operation checks it and reports `not_configured`,
 * so a deployment without the credential renders an honest "not available" state
 * instead of a 500. A single construction point also means the `auth` options
 * disabling session persistence are stated once.
 */
function getAdminClient(): SupabaseClient<Database> | null {
  let env: SupabaseEnvValues;
  try {
    env = getSupabaseServerEnv();
  } catch {
    return null;
  }

  return createClient<Database>(env.url, env.secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
