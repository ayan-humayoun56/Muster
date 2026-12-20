import type { EnumValue } from "@/types/database";

/**
 * Whether an employee's account exists, and what state it is in.
 *
 * ## The four things that are not the same thing
 *
 * The specification asks for an employee record to be distinguishable from a login
 * account, and for an account to be separately distinguishable from an activated
 * login. Those are three facts, held in three places, and conflating any two of them
 * produces a product that lies:
 *
 *  1. An **employee record** is a row in `employees`. The organization owns it. It
 *     exists whether or not anybody can sign in.
 *  2. A **login account** is a row in `auth.users`, linked by the nullable
 *     `employees.user_id`. Nobody can sign in without one.
 *  3. An **activated login** is an account whose membership is `ACTIVE`. An account
 *     can exist and still be refused at the door.
 *
 * A person who has joined but has not yet set a password has all three facts
 * arranged differently from a person who has left: one has an account and no
 * password, the other has neither. Rendering both as "not signed in" would be
 * accurate and useless.
 *
 * ## Why this is derived rather than stored
 *
 * The schema already holds everything needed: `employees.user_id` is nullable, and
 * `organization_members.status` is an enum that already contains `INVITED`. A fourth
 * table, or a column on `employees` such as `account_status`, would be a second
 * source of truth for a fact the existing two already determine — and it would be
 * able to disagree with them, which is the failure mode AGENTS.md §3.4 rules out.
 *
 * So the state is computed from the two columns wherever it is shown. The cost is a
 * second read, which `getEmployeeAccess` already performs; the benefit is that no
 * state can exist that the database does not actually hold.
 *
 * The one thing derivation cannot know is whether an email has been *delivered*, as
 * opposed to sent. `INVITED` means an account was created and access granted, not
 * that a message arrived. The wording throughout reflects that.
 */

/** Every account state the interface can show. */
export const ACCOUNT_STATES = [
  "not_provisioned",
  "invited",
  "active",
  "access_disabled",
  "access_removed",
  "account_orphaned",
] as const;

export type AccountState = (typeof ACCOUNT_STATES)[number];

/**
 * What one state looks like.
 *
 * `tone` drives the badge style and is never the only signal — every state also
 * carries a text label, which is the requirement that status is not conveyed by
 * colour alone.
 */
export type AccountStateDescriptor = {
  label: string;
  description: string;
  tone: "neutral" | "progress" | "success" | "warning" | "danger";
};

const DESCRIPTORS: Record<AccountState, AccountStateDescriptor> = {
  not_provisioned: {
    label: "No account",
    description:
      "This person has an employee record but cannot sign in. An account has to be created before they can be given access.",
    tone: "neutral",
  },

  invited: {
    label: "Invited",
    description:
      "An account exists and access has been granted, but the invitation has not been completed yet. They cannot sign in until they set a password.",
    tone: "progress",
  },

  active: {
    label: "Active",
    description:
      "The account exists, the membership is active, and this person can sign in.",
    tone: "success",
  },

  access_disabled: {
    label: "Access disabled",
    description:
      "The account still exists and its password still works. Access to this organization has been withdrawn, so every policy in the schema refuses to return this tenant's data.",
    tone: "warning",
  },

  access_removed: {
    label: "Access removed",
    description:
      "This person is no longer a member of the organization. The record is kept for history; the account can no longer read this tenant.",
    tone: "danger",
  },

  account_orphaned: {
    label: "Not a member",
    description:
      "This person has an account that belongs to a different organization. They have never been granted access here, so the roster entry and the account are not yet connected.",
    tone: "warning",
  },
};

/** How a state is described and coloured. */
export function accountStateDescriptor(state: AccountState): AccountStateDescriptor {
  return DESCRIPTORS[state];
}

/** The facts {@link deriveAccountState} needs. */
export type AccountFacts = {
  /** Whether `employees.user_id` links this record to a login account. */
  hasAccount: boolean;
  /** The membership status, or `null` when no membership row was found. */
  membershipStatus: EnumValue<"membership_status"> | null;
};

/**
 * Reduce two columns to one state.
 *
 * Total over {@link AccountFacts}, with no unreachable branch: every combination of
 * "has an account" and "membership status" produces a state, including the ones
 * that indicate a data problem. Returning a state for `account_orphaned` rather
 * than throwing is deliberate — a linked account with no membership here is a real
 * condition an administrator needs to see and fix, not an exception.
 *
 * Written as explicit branches rather than a lookup table because the order carries
 * the meaning: `hasAccount` is checked first, so a membership status on a record
 * with no account cannot be mistaken for a state that implies one.
 */
export function deriveAccountState({
  hasAccount,
  membershipStatus,
}: AccountFacts): AccountState {
  if (!hasAccount) return "not_provisioned";

  if (membershipStatus === null) return "account_orphaned";

  switch (membershipStatus) {
    case "INVITED":
      return "invited";
    case "ACTIVE":
      return "active";
    case "SUSPENDED":
      return "access_disabled";
    case "REMOVED":
      return "access_removed";
  }
}

/**
 * Whether an invitation would be a meaningful next step.
 *
 * Only `not_provisioned` and `account_orphaned` qualify. Offering it for `active`
 * would suggest re-inviting a colleague who is already signed in, and offering it
 * for `access_disabled` would offer to undo a suspension that was a deliberate
 * decision by somebody — the control for that is restoring access, which already
 * exists and is audited separately.
 */
export function isInvitable(state: AccountState): boolean {
  return state === "not_provisioned" || state === "account_orphaned";
}
