import { describe, expect, it } from "vitest";

import { ACCOUNT_STATES, type AccountState } from "./account-state";
import { accountInvitationAvailability } from "./invitation";

/**
 * The availability function is marked `server-only`, so importing it from a test is
 * deliberate rather than accidental: the marker is a bundler-level guard that stops
 * client components from pulling the module in, not a runtime check, so it resolves
 * the same file the server does and does not throw here. The test asserts the answers
 * that reach the interface, not the marker.
 */
describe("accountInvitationAvailability", () => {
  it("is unavailable for every state in this deployment, and never claims otherwise", () => {
    for (const state of ACCOUNT_STATES) {
      const availability = accountInvitationAvailability(state as AccountState);

      expect(availability.available).toBe(false);
    }
  });

  it("blames the deployment, not the person, when an account is missing", () => {
    const availability = accountInvitationAvailability("not_provisioned");

    expect(availability.available).toBe(false);
    expect(
      availability.available === false && availability.reason,
    ).toBe("provisioning_not_configured");
  });

  it("says no email was sent, so the interface cannot imply a message is in flight", () => {
    // The failure this guards against is a screen that reads "Invitation sent"
    // because the button existed. Nothing was sent, and the explanation has to make
    // that explicit rather than leaving it to be inferred from a disabled control.
    const availability = accountInvitationAvailability("not_provisioned");

    expect(availability.available === false && availability.explanation).toContain(
      "no email has been sent",
    );
  });

  it("points at the role controls when the person already has an account", () => {
    const availability = accountInvitationAvailability("active");

    expect(availability.available === false && availability.reason).toBe("not_invitable");
    expect(availability.available === false && availability.explanation).toContain(
      "role and access controls",
    );
  });

  it("routes a suspended account to the restore control rather than an invitation", () => {
    const availability = accountInvitationAvailability("access_disabled");

    expect(availability.available === false && availability.explanation).toContain(
      "role and access controls",
    );
  });

  it("never leaks a credential, a service key, or a provisioning URL", () => {
    // AGENTS.md §2.5 and §2.10. The explanation is rendered, so it is the one place
    // in this path where a copy-pasted key would end up in a user's browser.
    for (const state of ACCOUNT_STATES) {
      const availability = accountInvitationAvailability(state as AccountState);
      const text = availability.available ? "" : availability.explanation;

      expect(text).not.toMatch(/service_role|service role key|SUPABASE_SECRET/i);
      expect(text).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/);
      expect(text).not.toMatch(/password/i);
    }
  });
});
