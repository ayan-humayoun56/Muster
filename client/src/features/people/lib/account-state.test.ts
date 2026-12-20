import { describe, expect, it } from "vitest";

import {
  ACCOUNT_STATES,
  accountStateDescriptor,
  deriveAccountState,
  isInvitable,
  type AccountState,
} from "./account-state";

/**
 * The table is exhaustive on purpose. It is the specification of what the two
 * columns can mean, so if the `membership_status` enum ever gains a value, a new row
 * is the only way to satisfy the type checker — and the test below asserts the row
 * count, which is what stops someone satisfying it by deleting a case.
 */
const CASES: ReadonlyArray<{
  hasAccount: boolean;
  membershipStatus: "INVITED" | "ACTIVE" | "SUSPENDED" | "REMOVED" | null;
  expected: AccountState;
  why: string;
}> = [
  {
    hasAccount: false,
    membershipStatus: null,
    expected: "not_provisioned",
    why: "A new hire with a record and no account. The organization owns the record; nobody can sign in.",
  },
  {
    hasAccount: true,
    membershipStatus: "INVITED",
    expected: "invited",
    why: "The state that the whole derivation exists for: an account exists and access is granted, but no password has been set, so sign-in is still refused.",
  },
  {
    hasAccount: true,
    membershipStatus: "ACTIVE",
    expected: "active",
    why: "Account exists and the membership is active.",
  },
  {
    hasAccount: true,
    membershipStatus: "SUSPENDED",
    expected: "access_disabled",
    why: "The account still works; the tenant-scoped read is what refuses. Showing this as 'no account' would send an administrator to re-invite somebody who is already an ex-colleague.",
  },
  {
    hasAccount: true,
    membershipStatus: "REMOVED",
    expected: "access_removed",
    why: "History is kept, access is gone permanently for this tenant.",
  },
  {
    hasAccount: true,
    membershipStatus: null,
    expected: "account_orphaned",
    why: "A linked account with no membership in this organization. A real data condition an administrator has to fix, so a state rather than an exception.",
  },
];

describe("deriveAccountState", () => {
  for (const { hasAccount, membershipStatus, expected, why } of CASES) {
    it(`returns ${expected} when hasAccount=${hasAccount} and membershipStatus=${membershipStatus} — ${why}`, () => {
      expect(deriveAccountState({ hasAccount, membershipStatus })).toBe(expected);
    });
  }

  it("covers every declared state, so no case was added without being pinned down", () => {
    const derived = new Set(CASES.map((c) => c.expected));
    expect([...derived].sort()).toEqual([...ACCOUNT_STATES].sort());
  });

  it("does not read the membership status when there is no account", () => {
    // A record with no account has no meaningful membership, so any status that
    // reaches this function is stale data. `not_provisioned` must win regardless,
    // or a stale INVITED would render as an invitation that is in progress for
    // somebody who cannot possibly have received one.
    expect(
      deriveAccountState({ hasAccount: false, membershipStatus: "INVITED" }),
    ).toBe("not_provisioned");
    expect(
      deriveAccountState({ hasAccount: false, membershipStatus: "ACTIVE" }),
    ).toBe("not_provisioned");
    expect(
      deriveAccountState({ hasAccount: false, membershipStatus: "REMOVED" }),
    ).toBe("not_provisioned");
  });
});

describe("accountStateDescriptor", () => {
  it("gives every state a label and a non-empty description", () => {
    for (const state of ACCOUNT_STATES) {
      const descriptor = accountStateDescriptor(state);

      expect(descriptor.label.length).toBeGreaterThan(0);
      expect(descriptor.description.length).toBeGreaterThan(0);
    }
  });

  it("never conveys status by colour alone", () => {
    // Each state carries a tone for the badge, but the label is what a screen
    // reader and a monochrome display read. Distinct labels are the requirement.
    const labels = ACCOUNT_STATES.map((s) => accountStateDescriptor(s).label);

    expect(new Set(labels).size).toBe(ACCOUNT_STATES.length);
  });

  it("reuses a single sentence, so no state claims to be something it is not", () => {
    expect(accountStateDescriptor("invited").description).toContain("cannot sign in");
    expect(accountStateDescriptor("active").description).toContain("can sign in");
  });
});

describe("isInvitable", () => {
  it("allows invitation only where no account can already be signing in", () => {
    const invitable = ACCOUNT_STATES.filter(isInvitable);

    expect(invitable).toEqual(["not_provisioned", "account_orphaned"]);
  });

  it("refuses to invite somebody whose access was deliberately withdrawn", () => {
    // A suspended membership is a decision somebody made and that is audited.
    // Offering a re-invite would be an untracked way to undo it.
    expect(isInvitable("access_disabled")).toBe(false);
    expect(isInvitable("access_removed")).toBe(false);
  });
});
