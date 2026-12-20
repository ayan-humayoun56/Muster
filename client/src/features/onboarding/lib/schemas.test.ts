import { describe, expect, it } from "vitest";

import {
  accountStepSchema,
  createOrganizationFormSchema,
  createOrganizationSchema,
  hiddenFieldName,
  organizationStepSchema,
} from "./schemas";

/** A complete, valid submission. Each test changes exactly one field from this. */
const valid = {
  organizationName: "NRQ Dental Clinics",
  organizationSlug: "nrq-dental-clinics",
  timezone: "Europe/London",
  firstName: "Ayesha",
  lastName: "Muhammad",
  email: "ayesha@nrqdental.test",
  password: "Correct-horse-1",
  confirmPassword: "Correct-horse-1",
} as const;

/** The issue messages Zod recorded, flattened to one string for matching on. */
function messages(error: { issues: readonly { message: string }[] }): string {
  return error.issues.map((issue) => issue.message).join(" | ");
}

describe("createOrganizationSchema", () => {
  it("accepts a complete, valid submission", () => {
    const result = createOrganizationSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it("trims surrounding whitespace rather than storing it", () => {
    // " Acme " must not become an organization called " Acme ": it is rendered in a
    // page title and a shell header, where a leading space is visible.
    const result = createOrganizationSchema.safeParse({
      ...valid,
      organizationName: "  NRQ Dental Clinics  ",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.organizationName).toBe("NRQ Dental Clinics");
  });

  it("requires first and last name as separate values", () => {
    // The form collects two fields because `user_profiles.full_name` is one column
    // and a single free-text box produces a value that can never be split later. The
    // schema is what stops one field being submitted for both.
    const result = createOrganizationSchema.safeParse({ ...valid, firstName: "" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(messages(result.error)).toMatch(/first name/i);
  });

  it("rejects a name that is only whitespace", () => {
    const result = createOrganizationSchema.safeParse({ ...valid, lastName: "   " });
    expect(result.success).toBe(false);
  });

  it("accepts names that are not Latin-script", () => {
    // No "must look like a name" rule. A validation rule that assumes Latin script
    // quietly excludes people; scripts that are entirely valid names must pass.
    for (const name of ["北京", "محمد", "Θεοδώρα", "Ольга", "जान्हवी"]) {
      const result = createOrganizationSchema.safeParse({
        ...valid,
        firstName: name,
        lastName: name,
      });
      expect(result.success, name).toBe(true);
    }
  });

  it("rejects a password confirmation that does not match", () => {
    const result = createOrganizationSchema.safeParse({ ...valid, confirmPassword: "Different-2" });
    expect(result.success).toBe(false);
    if (result.success) return;

    // The issue is attached to the confirmation field, so the form highlights the
    // field that is actually wrong rather than the whole form.
    expect(result.error.issues.some((i) => i.path[0] === "confirmPassword")).toBe(true);
    expect(messages(result.error)).toMatch(/do not match/i);
  });

  it("requires the confirmation to be present", () => {
    const result = createOrganizationSchema.safeParse({ ...valid, confirmPassword: "" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(messages(result.error)).toMatch(/confirm your password/i);
  });

  it("applies the shared password policy rather than a local one", () => {
    // The rule is one policy for the product, defined once in the auth module. A
    // second copy here would drift from it, and the drift would show up as
    // "my old password stopped working" rather than as a validation error.
    const result = createOrganizationSchema.safeParse({ ...valid, password: "short" });
    expect(result.success).toBe(false);
  });

  it("enforces the organization name bounds", () => {
    expect(createOrganizationSchema.safeParse({ ...valid, organizationName: "A" }).success).toBe(
      false,
    );
    expect(
      createOrganizationSchema.safeParse({ ...valid, organizationName: "x".repeat(121) }).success,
    ).toBe(false);
    expect(
      createOrganizationSchema.safeParse({ ...valid, organizationName: "x".repeat(120) }).success,
    ).toBe(true);
  });

  it("does not collect a country, currency, or status", () => {
    // `organizations` has no `country` column and the tenant's status and currency
    // are not the signer's to assert. The schema is the record of that decision: if
    // one of these fields ever appears here, someone has added an input the database
    // has nowhere to put.
    for (const absent of ["country", "currency", "status", "plan", "phone"]) {
      expect(valid).not.toHaveProperty(absent);
      expect(createOrganizationSchema.safeParse({ ...valid, [absent]: "anything" }).success).toBe(
        true,
      );
    }
  });
});

describe("organizationStepSchema", () => {
  it("validates the organization subset alone", () => {
    expect(
      organizationStepSchema.safeParse({
        organizationName: "NRQ Dental Clinics",
        organizationSlug: "nrq-dental-clinics",
        timezone: "Europe/London",
      }).success,
    ).toBe(true);
  });

  it("rejects a malformed slug with wording that names the rule", () => {
    const result = organizationStepSchema.safeParse({
      organizationName: "NRQ Dental Clinics",
      organizationSlug: "NRQ Dental Clinics",
      timezone: "Europe/London",
    });
    expect(result.success).toBe(false);
    if (result.success) return;

    // Not "invalid input". The person can only fix this if they are told what the
    // rule is.
    expect(messages(result.error)).toMatch(/lowercase/i);
  });

  it("rejects a slug containing spaces, pointing at the hyphens rule", () => {
    const result = organizationStepSchema.safeParse({
      organizationName: "NRQ Dental Clinics",
      organizationSlug: "nrq dental clinics",
      timezone: "Europe/London",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(messages(result.error)).toMatch(/hyphen/i);
  });

  it("requires a timezone in IANA form", () => {
    for (const timezone of ["Europe/London", "America/New_York", "Asia/Karachi", "Etc/UTC"]) {
      expect(
        organizationStepSchema.safeParse({
          organizationName: "Acme",
          organizationSlug: "acme",
          timezone,
        }).success,
        timezone,
      ).toBe(true);
    }

    for (const timezone of ["GMT+5", "London", "Europe London", "PST", ""]) {
      expect(
        organizationStepSchema.safeParse({
          organizationName: "Acme",
          organizationSlug: "acme",
          timezone,
        }).success,
        timezone,
      ).toBe(false);
    }
  });

  it("requires an explicit timezone rather than accepting an inferred default", () => {
    // Attendance boundaries are interpreted in the tenant's local time, so a guessed
    // zone silently shifts every check-in threshold. An empty value is invalid.
    const result = organizationStepSchema.safeParse({
      organizationName: "Acme",
      organizationSlug: "acme",
      timezone: "",
    });
    expect(result.success).toBe(false);
  });

  it("ignores account fields, which belong to step two", () => {
    // A `.pick`, not a hand-written second schema: the two steps cannot disagree
    // about the organization's rules.
    expect(
      organizationStepSchema.safeParse({
        organizationName: "Acme",
        organizationSlug: "acme",
        timezone: "Europe/London",
        email: "not-an-email",
      }).success,
    ).toBe(true);
  });
});

describe("accountStepSchema", () => {
  const account = {
    firstName: "Ayesha",
    lastName: "Muhammad",
    email: "ayesha@nrqdental.test",
    password: "Correct-horse-1",
    confirmPassword: "Correct-horse-1",
  };

  it("validates the account subset alone", () => {
    expect(accountStepSchema.safeParse(account).success).toBe(true);
  });

  it("still catches a mismatch in this subset", () => {
    // The reason this subset carries its own `.refine` rather than inheriting one: a
    // `.pick()` drops the enclosing object's refinements, so without this the
    // account step would validate happily and fail only on submit.
    const result = accountStepSchema.safeParse({ ...account, confirmPassword: "Other-pass-2" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(messages(result.error)).toMatch(/do not match/i);
  });

  it("requires a valid email address", () => {
    for (const email of ["not-an-email", "ayesha@", "@nrqdental.test", "a b@nrqdental.test", ""]) {
      expect(accountStepSchema.safeParse({ ...account, email }).success, email).toBe(false);
    }
  });

  it("agrees with the whole schema about a mismatch", () => {
    // Both entry points to the same rules must reach the same conclusion, or the
    // person is shown a different error depending on which step they were on.
    const mismatched = { ...account, confirmPassword: "Other-pass-2" };
    expect(accountStepSchema.safeParse(mismatched).success).toBe(
      createOrganizationSchema.safeParse({ ...valid, ...mismatched }).success,
    );
  });
});

describe("createOrganizationFormSchema", () => {
  it("accepts a submission with the hidden field empty", () => {
    expect(
      createOrganizationFormSchema.safeParse({ ...valid, [hiddenFieldName]: "" }).success,
    ).toBe(true);
  });

  it("rejects a submission where a bot filled the hidden field", () => {
    // Bots fill every field they find. A field that must arrive empty is the cheapest
    // signal available without a third-party service, and it costs one hidden input.
    // The rejection is generic on purpose: a message explaining the honeypot teaches
    // a bot author what to leave out.
    const result = createOrganizationFormSchema.safeParse({
      ...valid,
      [hiddenFieldName]: "https://spam.example",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(messages(result.error)).toMatch(/rejected/i);
  });

  it("requires every field, so a dropped input cannot reach the action undefined", () => {
    // If a field were removed from the shared object and not restored here, the
    // server action would read `undefined` from the FormData and reject the
    // submission with an error the form never displayed. Dropping one field at a
    // time is what catches that.
    const complete = { ...valid, [hiddenFieldName]: "" };

    for (const field of Object.keys(valid)) {
      const partial: Record<string, unknown> = { ...complete };
      delete partial[field];

      expect(
        createOrganizationFormSchema.safeParse(partial).success,
        `omitting ${field} should fail`,
      ).toBe(false);
    }

    expect(createOrganizationFormSchema.safeParse(complete).success).toBe(true);
  });
});
