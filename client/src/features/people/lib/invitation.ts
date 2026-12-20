import "server-only";

import { isInvitable, type AccountState } from "./account-state";

/**
 * Whether this deployment can actually create an account.
 *
 * ## Why this is a module and not a boolean in a component
 *
 * Creating a login account means writing to `auth.users`, which needs the service
 * role key. AGENTS.md §2.5 says the secret key bypasses Row Level Security and must
 * never serve a user request, so there is deliberately no such client in this
 * process, and §2.7 requires authorization to be enforced server-side for every
 * action — which is exactly the guarantee a service-role client placed in a Next.js
 * server action would surrender.
 *
 * The result is that the honest answer is currently always "no", and the interface
 * has to say so. This module is where that answer lives, for two reasons:
 *
 *  - It is one function, so the day a privileged path is added the whole interface
 *    changes state together instead of one screen being quietly wrong.
 *  - It is server-only and it does not read a client-supplied value, so the
 *    availability shown is the deployment's, not the caller's claim about it.
 *
 * ## What a privileged integration would look like
 *
 * Not a service-role client in the application server. A Supabase Edge Function
 * holding the key in its own environment, reachable only by an authenticated
 * organization administrator, with its own rate limiting and audit trail. That
 * function is out of scope here and is recorded as a prerequisite in
 * `docs/employees.md`. Writing it as an in-process admin client instead would make
 * "the browser asked for it" sufficient to create an identity in any tenant, which
 * is the specific outcome §2.5 exists to prevent.
 *
 * The local seed creates accounts directly, so development and test environments
 * have real accounts without any of this. A deployment is not "unconfigured" for
 * that reason — the seed provisions the accounts that exist rather than sending
 * invitations for them.
 */

/** Why invitation is unavailable, in words safe to put in front of a user. */
export type InvitationUnavailableReason = "provisioning_not_configured" | "not_invitable";

export type InvitationAvailability =
  | { available: true }
  | { available: false; reason: InvitationUnavailableReason; explanation: string };

/**
 * The message shown when a control is present but cannot do its job.
 *
 * Written to be read by somebody who is trying to onboard a colleague and has just
 * hit a wall. It says three things: this is not your fault, this is not finished, and
 * here is the route that works today. It never claims the invitation was sent, never
 * says "coming soon", and never suggests a workaround that would bypass the
 * provisioning path.
 */
const EXPLANATIONS: Record<InvitationUnavailableReason, string> = {
  provisioning_not_configured:
    "This deployment cannot send invitations, so no email has been sent. Account creation runs outside Muster — ask whoever provisions accounts for your organization, or run the documented provisioning script.",

  not_invitable:
    "This person is not in a state that can be invited. Their access is changed from the role and access controls, not by sending another invitation.",
};

/**
 * Whether the interface may offer to send an invitation.
 *
 * A deployment-level fact, evaluated on the server. The account state is passed in
 * rather than looked up so the caller has already established it under RLS, and so
 * this function stays a pure decision about *this person* given *this deployment* —
 * which makes it testable without a database or a running auth server.
 */
export function accountInvitationAvailability(state: AccountState): InvitationAvailability {
  if (!isInvitable(state)) {
    return {
      available: false,
      reason: "not_invitable",
      explanation: EXPLANATIONS.not_invitable,
    };
  }

  // The deployment gate. Written as a named constant rather than an inline `false`
  // so that enabling it later is a single, visible edit with a comment attached
  // explaining the Edge Function that must exist first — and so a reader can
  // confirm, without running anything, that nothing is silently pretending to work.
  const PRIVILEGED_PROVISIONING_CONFIGURED = false;

  if (!PRIVILEGED_PROVISIONING_CONFIGURED) {
    return {
      available: false,
      reason: "provisioning_not_configured",
      explanation: EXPLANATIONS.provisioning_not_configured,
    };
  }

  return { available: true };
}
