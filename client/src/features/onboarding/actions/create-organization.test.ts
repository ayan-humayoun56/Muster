import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createOrganizationAction, type CreateOrganizationState } from "./create-organization";
import { ONBOARDING_LIMITS, resetRateLimits } from "../lib/rate-limit";

/**
 * The parts of `createOrganizationAction` that only exist in this flow.
 *
 * The SQL suite proves the function writes the right rows atomically. It cannot
 * prove anything about the order of operations around it, and the order is where
 * the damage would be: an identity created and not cleaned up is an address
 * permanently registered against nothing, and the person's own retry is then
 * refused as "already registered".
 *
 * Only the four modules that reach the network or the environment are mocked. The
 * schemas, the slug rules and the rate limiter are the real implementations --
 * replacing them with stubs would let the ordering assertions pass while the code
 * that guards them was broken.
 */
vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "x-forwarded-for": "203.0.113.7" })),
}));

vi.mock("@/lib/env-server", () => ({
  isOnboardingConfigured: () => configured,
}));

const createOnboardingIdentity = vi.fn();
const deleteOnboardingIdentity = vi.fn();
const provisionOrganizationWithOwner = vi.fn();
const signInWithPassword = vi.fn();

vi.mock("@/lib/supabase/provisioning", () => ({
  createOnboardingIdentity: (...args: unknown[]) => createOnboardingIdentity(...args),
  deleteOnboardingIdentity: (...args: unknown[]) => deleteOnboardingIdentity(...args),
  provisionOrganizationWithOwner: (...args: unknown[]) => provisionOrganizationWithOwner(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () =>
    Promise.resolve({ auth: { signInWithPassword: (...args: unknown[]) => signInWithPassword(...args) } }),
}));

let configured = true;

const OWNER_ID = "3f6b1a52-9c4d-4a0e-8f31-2b7c5d9e1a44";

/** A submission that passes every schema rule, so tests vary one thing at a time. */
function submission(overrides: Record<string, string> = {}): FormData {
  const form = new FormData();
  const values: Record<string, string> = {
    organizationName: "Acme Analytics",
    organizationSlug: "acme-analytics",
    timezone: "Europe/London",
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@acme.example",
    password: "CorrectHorse9Battery",
    confirmPassword: "CorrectHorse9Battery",
    organization_website_confirm: "",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
}

async function submit(form = submission()): Promise<CreateOrganizationState> {
  return createOrganizationAction({}, form);
}

const identityOk = { ok: true as const, userId: OWNER_ID };
const provisionOk = {
  ok: true as const,
  organization: {
    organizationId: "9c1d2e3f-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
    name: "Acme Analytics",
    slug: "acme-analytics",
  },
};

beforeEach(() => {
  resetRateLimits();
  configured = true;
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);

  createOnboardingIdentity.mockResolvedValue(identityOk);
  deleteOnboardingIdentity.mockResolvedValue(undefined);
  provisionOrganizationWithOwner.mockResolvedValue(provisionOk);
  signInWithPassword.mockResolvedValue({ error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createOrganizationAction", () => {
  it("creates the identity before provisioning, because the membership references it", async () => {
    await submit();

    expect(createOnboardingIdentity).toHaveBeenCalledOnce();
    expect(provisionOrganizationWithOwner).toHaveBeenCalledOnce();
    expect(createOnboardingIdentity.mock.invocationCallOrder[0]).toBeLessThan(
      provisionOrganizationWithOwner.mock.invocationCallOrder[0]!,
    );
  });

  it("passes the owner id from the new identity into the database function", async () => {
    await submit();

    expect(provisionOrganizationWithOwner).toHaveBeenCalledWith(
      expect.objectContaining({ ownerUserId: OWNER_ID }),
    );
  });

  it("returns the created organization and signs the person in", async () => {
    const state = await submit();

    expect(state.created).toEqual({
      organizationName: "Acme Analytics",
      organizationSlug: "acme-analytics",
      verificationRequired: false,
      email: "ada@acme.example",
    });
    // The confirmation field is a client-side guard against a typo. It must never be
    // forwarded: the auth server takes a password, and every additional copy of one
    // is another place it can be logged or read.
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "ada@acme.example",
      password: "CorrectHorse9Battery",
    });
  });

  it("keeps the organization when the sign-in fails, and still reports success", async () => {
    signInWithPassword.mockResolvedValue({ error: { status: 500, message: "cookie write failed" } });

    const state = await submit();

    // Tearing down a committed, correct tenant because a cookie write failed would
    // destroy a real signup to punish a session problem.
    expect(state.created).toBeDefined();
    expect(deleteOnboardingIdentity).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      "[onboarding] organization created but sign-in failed",
      expect.objectContaining({ organizationId: provisionOk.organization.organizationId }),
    );
  });

  it("logs the sign-in failure without the email address or the password", async () => {
    signInWithPassword.mockResolvedValue({ error: { status: 500, message: "boom" } });

    await submit();

    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain("ada@acme.example");
    expect(logged).not.toContain("CorrectHorse9Battery");
  });

  describe("compensation", () => {
    it("deletes the identity it created when provisioning fails", async () => {
      provisionOrganizationWithOwner.mockResolvedValue({
        ok: false,
        failure: { kind: "database_error", detail: "23505 duplicate key" },
      });

      const state = await submit();

      // Without this the address is registered against an identity belonging to no
      // organization, and the person's own retry is refused as already-registered.
      expect(deleteOnboardingIdentity).toHaveBeenCalledWith(OWNER_ID);
      expect(state.created).toBeUndefined();
    });

    it("does not delete anything when provisioning succeeds", async () => {
      await submit();

      expect(deleteOnboardingIdentity).not.toHaveBeenCalled();
    });

    it("does not attempt compensation when the identity itself was never created", async () => {
      createOnboardingIdentity.mockResolvedValue({
        ok: false,
        failure: { kind: "database_error", detail: "auth server down" },
      });

      await submit();

      expect(provisionOrganizationWithOwner).not.toHaveBeenCalled();
      expect(deleteOnboardingIdentity).not.toHaveBeenCalled();
    });

    it("still reports the failure to the person when compensation succeeds", async () => {
      provisionOrganizationWithOwner.mockResolvedValue({
        ok: false,
        failure: { kind: "database_error", detail: "23505" },
      });

      const state = await submit();

      expect(state.formError).toContain("Nothing was saved");
    });
  });

  describe("what the browser is told", () => {
    it("reports a taken slug precisely, because a slug is a public URL", async () => {
      provisionOrganizationWithOwner.mockResolvedValue({ ok: false, failure: { kind: "slug_taken" } });

      const state = await submit();

      expect(state.errors?.organizationSlug).toMatch(/already in use/i);
    });

    it("does not disclose that an address is already registered", async () => {
      createOnboardingIdentity.mockResolvedValue({
        ok: false,
        failure: { kind: "email_in_use" },
      });

      const state = await submit();

      const message = state.formError ?? "";
      expect(message).not.toContain("ada@acme.example");
      expect(message).not.toMatch(/already (registered|exists|taken)/i);
      expect(message).toMatch(/sign in instead/i);
    });

    it("gives the email-in-use message the same shape as an unrelated database failure", async () => {
      createOnboardingIdentity.mockResolvedValue({ ok: false, failure: { kind: "email_in_use" } });
      const emailInUse = await submit();

      resetRateLimits();
      provisionOrganizationWithOwner.mockResolvedValue({
        ok: false,
        failure: { kind: "database_error", detail: "23505" },
      });
      const databaseError = await submit();

      // A public form whose wording distinguishes the two is an existence oracle
      // regardless of whether the individual message is polite.
      expect(emailInUse.formError).toMatch(/^We could not finish setting up your organization/);
      expect(databaseError.formError).toMatch(/^We could not finish setting up your organization/);
    });

    it("never passes a provider message through to the browser", async () => {
      provisionOrganizationWithOwner.mockResolvedValue({
        ok: false,
        failure: {
          kind: "database_error",
          detail:
            'duplicate key value violates unique constraint "organizations_slug_key" (Detail: Key (slug)=(acme) already exists.)',
        },
      });

      const state = await submit();

      expect(state.formError).not.toMatch(/constraint|duplicate key|Detail:/i);
    });

    it("keeps the provider detail in the log, where it belongs", async () => {
      provisionOrganizationWithOwner.mockResolvedValue({
        ok: false,
        failure: { kind: "database_error", detail: 'violates unique constraint "organizations_slug_key"' },
      });

      await submit();

      expect(console.error).toHaveBeenCalledWith(
        "[onboarding] signup failed",
        expect.objectContaining({ detail: expect.stringContaining("organizations_slug_key") }),
      );
    });
  });

  describe("what must never reach the network", () => {
    it("creates nothing when the honeypot is filled", async () => {
      const state = await submit(submission({ organization_website_confirm: "https://spam.example" }));

      // Rejected by validation, not by the explicit honeypot guard further down: the
      // schema caps the field at zero characters, so a filled one never reaches it.
      // The action says so itself, and this test pins the reachable behaviour rather
      // than the branch that cannot be entered.
      expect(state.errors).toBeDefined();
      expect(state.created).toBeUndefined();
      expect(createOnboardingIdentity).not.toHaveBeenCalled();
      expect(provisionOrganizationWithOwner).not.toHaveBeenCalled();
    });

    it("does not explain the honeypot rejection, so a bot learns nothing from retrying", async () => {
      const state = await submit(submission({ organization_website_confirm: "https://spam.example" }));

      const text = JSON.stringify(state).toLowerCase();
      expect(text).not.toContain("honeypot");
      expect(text).not.toContain("hidden");
      expect(text).not.toContain("bot");
    });

    it("creates nothing when the submission fails validation", async () => {
      const state = await submit(submission({ organizationSlug: "Not A Slug" }));

      expect(state.errors).toBeDefined();
      expect(createOnboardingIdentity).not.toHaveBeenCalled();
    });

    it("creates nothing when the deployment has no server credential", async () => {
      configured = false;

      const state = await submit();

      expect(state.formError).toMatch(/not available in this deployment/i);
      expect(createOnboardingIdentity).not.toHaveBeenCalled();
      expect(provisionOrganizationWithOwner).not.toHaveBeenCalled();
    });
  });

  describe("rate limiting", () => {
    it("refuses the request past the limit without creating anything", async () => {
      for (let attempt = 0; attempt < ONBOARDING_LIMITS.createOrganization.limit; attempt += 1) {
        expect((await submit()).created).toBeDefined();
      }
      vi.clearAllMocks();

      const state = await submit();

      expect(state.formError).toMatch(/Too many organizations/i);
      expect(createOnboardingIdentity).not.toHaveBeenCalled();
      expect(provisionOrganizationWithOwner).not.toHaveBeenCalled();
    });

    it("does not consume an attempt for a submission that never reached the network", async () => {
      // A stuck retry loop is what the limit is actually for; a form that fails
      // validation must not spend the person's budget.
      for (let attempt = 0; attempt < ONBOARDING_LIMITS.createOrganization.limit; attempt += 1) {
        await submit(submission({ email: "not-an-email" }));
      }

      expect((await submit()).created).toBeDefined();
    });
  });
});
