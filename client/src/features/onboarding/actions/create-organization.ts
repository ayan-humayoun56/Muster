"use server";

import { headers } from "next/headers";

import { isOnboardingConfigured } from "@/lib/env-server";
import {
  createOnboardingIdentity,
  deleteOnboardingIdentity,
  provisionOrganizationWithOwner,
  type ProvisionFailure,
} from "@/lib/supabase/provisioning";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toFieldErrors } from "@/features/auth/lib/schemas";
import { checkRateLimit, identifyRequester, ONBOARDING_LIMITS } from "../lib/rate-limit";
import { createOrganizationFormSchema, hiddenFieldName, SLUG_TAKEN_MESSAGE } from "../lib/schemas";

/**
 * Self-service organization creation.
 *
 * ## What this is allowed to do that no other action is
 *
 * It creates an auth identity, a tenant, a profile, a membership and two audit
 * rows. Everything else in the application reads and writes under the caller's own
 * session, with Row Level Security deciding what is visible. This action is the
 * single exception, and it is forced by the shape of the problem rather than chosen
 * for convenience: to become the first administrator of a tenant you must write the
 * membership row that grants you administration, and the RLS policies correctly
 * refuse to let a caller do that for themselves.
 *
 * `provision_organization_with_owner` performs the four database writes in one
 * transaction and is callable only by `service_role`. Migration 016 explains why
 * each individual write is impossible under RLS, and why the set must be atomic.
 *
 * ## The order, and what each step's failure means
 *
 * ```text
 *   1. validate                no side effects; a failure costs nothing
 *   2. honeypot                no side effects
 *   3. rate limit              no side effects
 *   4. configuration check     no side effects
 *   5. create auth identity    ← the first irreversible step
 *   6. provision (transaction) ← org, profile, membership, audit
 *   7. sign in                 ← establishes the session cookies
 * ```
 *
 * Step 5 has to precede step 6, because `organization_members.user_id` references
 * `auth.users`. That makes it the only step that can leave residue when a later step
 * fails, which is why step 7's failure is the interesting case:
 *
 *  - **Step 6 fails** → the identity is deleted. Nothing observable remains and the
 *    address is free to retry. This is the compensation path.
 *  - **Step 7 fails** → the organization, membership and audit rows are committed,
 *    complete and correct, and the person simply signs in through `/login` like
 *    anybody else. Tearing down a perfectly good tenant because a cookie write
 *    failed would be worse than the problem it solves, so the signup is reported as
 *    successful and the destination asks for a sign-in if it has to.
 *
 * ## Why step 7 signs in with the password a second time
 *
 * `auth.admin.createUser` mints an identity; it does not produce a session, and the
 * privileged client is configured never to hold one. Establishing the session is
 * therefore an ordinary sign-in — the same call the login form makes. The password
 * goes to the auth server twice, over TLS both times, and nowhere else: not to the
 * database, not to a log, not into the return value. Minting a session with the
 * secret key instead would put the privileged client in the business of handling
 * tokens, which is more authority than this flow needs.
 *
 * ## Account enumeration
 *
 * Step 5 can tell that an address is already registered, and that fact is **not**
 * passed to the browser. A public signup form that distinguishes "no such account"
 * from "created" is a lookup table for who holds an account with a company — which
 * is exactly the question an attacker wants answered before choosing a phishing
 * target. Both outcomes return the same neutral sentence and differ only in the
 * server log.
 *
 * The slug is the opposite trade, and deliberately so: it *is* reported, because a
 * slug is a public URL that anybody can discover by requesting it. "That web address
 * is already in use" leaks nothing and saves a person a pointless round trip.
 */

/**
 * The state the two-step form renders.
 *
 * A type-only export, which is permitted in a `"use server"` module: types are
 * erased before the build checks exports, so unlike a `const` this does not have to
 * live in a separate module.
 */
export type CreateOrganizationState = {
  errors?: Record<string, string>;
  formError?: string;
  /** The organization now exists and the caller is signed in. */
  created?: {
    organizationName: string;
    organizationSlug: string;
    /**
     * Whether the owner still has to verify their email address.
     *
     * Currently always `false`, because the identity is created confirmed.
     * `createOnboardingIdentity` documents why. The field exists so that moving to
     * real email verification is a change of one value rather than a branch written
     * from scratch later, and so this screen's wording is derived from a fact
     * instead of hard-coded.
     */
    verificationRequired: boolean;
    email: string;
  };
} & Record<string, unknown>;

export async function createOrganizationAction(
  _previousState: CreateOrganizationState,
  formData: FormData,
): Promise<CreateOrganizationState> {
  // --- 1. Validate --------------------------------------------------------
  // Before anything else and before any network call. The client-side copy of these
  // rules is for responsiveness; this copy is the one that decides.
  const parsed = createOrganizationFormSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    return { errors: toFieldErrors(parsed.error) };
  }

  const { organizationName, organizationSlug, timezone, firstName, lastName, email, password } =
    parsed.data;

  // --- 2. Honeypot --------------------------------------------------------
  // The schema caps this field at zero characters, so a filled one has already
  // failed validation above and this branch is unreachable through the form. It is
  // kept as an explicit guard because the honeypot is a security control, and a
  // security control that depends on a validation rule someone might later relax is
  // not a control.
  if (formData.get(hiddenFieldName)) {
    return { formError: "This submission could not be accepted." };
  }

  // --- 3. Rate limit ------------------------------------------------------
  const requester = identifyRequester(await headers());
  const limit = checkRateLimit(`create-organization:${requester}`, {
    ...ONBOARDING_LIMITS.createOrganization,
  });

  if (!limit.allowed) {
    return {
      formError: `Too many organizations have been created from this network. Try again in ${formatWait(limit.retryAfterSeconds)}.`,
    };
  }

  // --- 4. Configuration ---------------------------------------------------
  // Before the first write, and reported as a deployment state rather than a
  // validation failure, so nobody concludes they mistyped their organization name.
  if (!isOnboardingConfigured()) {
    console.error("[onboarding] SUPABASE_SECRET_KEY is not set; self-service signup is unavailable");
    return { formError: ONBOARDING_UNAVAILABLE };
  }

  const fullName = `${firstName} ${lastName}`.trim();

  // --- 5. Auth identity ---------------------------------------------------
  const identity = await createOnboardingIdentity({ email, password, fullName });

  if (!identity.ok) {
    return provisioningFailureState(identity.failure, "create-identity");
  }

  // --- 6. Provision -------------------------------------------------------
  const provisioned = await provisionOrganizationWithOwner({
    ownerUserId: identity.userId,
    organizationName,
    organizationSlug,
    timezone,
    ownerFullName: fullName,
  });

  if (!provisioned.ok) {
    // Compensation. Without it, the address would be registered against an identity
    // that belongs to no organization, and the person's own retry would be refused
    // as "already registered" — a signup that fails, leaves a trace, and cannot be
    // repeated. Documented at length on `deleteOnboardingIdentity`.
    await deleteOnboardingIdentity(identity.userId);

    return provisioningFailureState(provisioned.failure, "provision");
  }

  // --- 7. Sign in ---------------------------------------------------------
  const supabase = await createSupabaseServerClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

  if (signInError) {
    // The tenant is committed and correct. Recorded with the organization id, which
    // is the one piece of context needed to investigate, and with no email address
    // and no password.
    console.error("[onboarding] organization created but sign-in failed", {
      organizationId: provisioned.organization.organizationId,
      status: signInError.status ?? "unknown",
    });
  }

  return {
    created: {
      organizationName: provisioned.organization.name,
      organizationSlug: provisioned.organization.slug,
      verificationRequired: false,
      email,
    },
  };
}

/**
 * Read the submission.
 *
 * `formData.get` returns `FormDataEntryValue | null`, and the distinction matters: a
 * `null` reaches Zod as a genuinely missing field while an empty string reaches it
 * as a field the person deliberately blanked. The form's messages say different
 * things for those, so the values are passed through rather than coerced.
 */
function readForm(formData: FormData): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    values[key] = value;
  }
  return values;
}

/** Shown when a deployment has no server credential for onboarding. */
const ONBOARDING_UNAVAILABLE =
  "Creating an organization is not available in this deployment. Please contact your administrator.";

/**
 * Turn a provisioning failure into something a person can act on.
 *
 * The only place a failure is logged with enough detail to diagnose. Nothing from
 * the provider reaches the browser: `AGENTS.md` §2.9 requires provider errors to be
 * translated rather than shown, and a Postgres message can name constraints, columns
 * and values.
 */
function provisioningFailureState(
  failure: ProvisionFailure,
  stage: string,
): CreateOrganizationState {
  switch (failure.kind) {
    case "slug_taken":
      return { errors: { organizationSlug: SLUG_TAKEN_MESSAGE } };

    case "email_in_use":
      // Neutral on purpose — see the enumeration note at the top of this file. The
      // real reason goes to the log, without the address.
      console.warn("[onboarding] signup refused: address already registered", { stage });
      return {
        formError:
          "We could not finish setting up your organization with those details. If you have already created one, sign in instead.",
      };

    case "not_configured":
      console.error("[onboarding] self-service signup unavailable: no server credentials");
      return { formError: ONBOARDING_UNAVAILABLE };

    case "database_error":
      console.error("[onboarding] signup failed", { stage, detail: failure.detail });
      return {
        formError:
          "We could not finish setting up your organization. Nothing was saved, so you can try again.",
      };
  }
}

/** Seconds rendered as words, so the message does not read like a log line. */
function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;

  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}
