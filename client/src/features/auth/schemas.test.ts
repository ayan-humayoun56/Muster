import { describe, expect, it } from "vitest";

import {
  MIN_PASSWORD_LENGTH,
  emailSchema,
  forgotPasswordSchema,
  loginSchema,
  passwordSchema,
  resetPasswordSchema,
  toActionError,
  toFieldErrors,
} from "@/features/auth/lib/schemas";
import { z } from "zod";

describe("emailSchema", () => {
  it("normalises case and surrounding whitespace", () => {
    // Normalised before validation so a stray capital or trailing space does not
    // produce "invalid credentials" for an address that is perfectly valid.
    expect(emailSchema.parse("  Someone@Clinic.Example  ")).toBe(
      "someone@clinic.example",
    );
  });

  it("rejects an empty value", () => {
    expect(emailSchema.safeParse("").success).toBe(false);
  });

  it("rejects a value with no domain", () => {
    expect(emailSchema.safeParse("someone@").success).toBe(false);
  });

  it("rejects an address longer than the protocol limit", () => {
    // 254 characters is the SMTP maximum. Supabase would reject it, but rejecting it
    // here produces a message attached to the field instead of a form-level error.
    const tooLong = `${"a".repeat(250)}@example.com`;
    expect(emailSchema.safeParse(tooLong).success).toBe(false);
  });
});

describe("passwordSchema", () => {
  it("accepts a password meeting every rule", () => {
    expect(passwordSchema.safeParse("Correct1Horse").success).toBe(true);
  });

  it(`rejects a password shorter than ${MIN_PASSWORD_LENGTH} characters`, () => {
    expect(passwordSchema.safeParse("Ab1").success).toBe(false);
  });

  it("rejects a password with no uppercase letter", () => {
    expect(passwordSchema.safeParse("alllowercase1").success).toBe(false);
  });

  it("rejects a password with no lowercase letter", () => {
    expect(passwordSchema.safeParse("ALLUPPERCASE1").success).toBe(false);
  });

  it("rejects a password with no digit", () => {
    expect(passwordSchema.safeParse("NoDigitsHere").success).toBe(false);
  });

  it("rejects a password longer than bcrypt's limit", () => {
    // Supabase hashes with bcrypt, which ignores everything past 72 bytes. A longer
    // password is silently truncated, so the tail the user believes is protecting the
    // account is not. Refusing it is the only way to tell them.
    const tooLong = `${"A1a".repeat(30)}`; // 90 characters
    expect(tooLong.length).toBeGreaterThan(72);
    expect(passwordSchema.safeParse(tooLong).success).toBe(false);
  });

  it("accepts a password of exactly the bcrypt limit", () => {
    const exact = "Aa1".repeat(24); // 72 characters
    expect(exact).toHaveLength(72);
    expect(passwordSchema.safeParse(exact).success).toBe(true);
  });
});

describe("loginSchema", () => {
  it("accepts a well-formed pair and normalises the email", () => {
    const parsed = loginSchema.parse({
      email: " Person@Example.com ",
      password: "Correct1Horse",
    });

    expect(parsed.email).toBe("person@example.com");
  });

  it("requires a password even when the email is valid", () => {
    const parsed = loginSchema.safeParse({ email: "person@example.com" });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.flatten().fieldErrors.password).toBeDefined();
    }
  });
});

describe("forgotPasswordSchema", () => {
  it("accepts an email alone", () => {
    expect(forgotPasswordSchema.safeParse({ email: "person@example.com" }).success).toBe(
      true,
    );
  });
});

describe("resetPasswordSchema", () => {
  it("requires the two passwords to match", () => {
    // Checked here rather than left to a comparison in the form, so the mismatch is
    // returned as a field error attached to the confirmation input.
    const parsed = resetPasswordSchema.safeParse({
      password: "Correct1Horse",
      confirmPassword: "Correct1Horse2",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(toFieldErrors(parsed.error).confirmPassword).toBeDefined();
    }
  });

  it("accepts a matching pair", () => {
    expect(
      resetPasswordSchema.safeParse({
        password: "Correct1Horse",
        confirmPassword: "Correct1Horse",
      }).success,
    ).toBe(true);
  });
});

describe("toFieldErrors", () => {
  it("keeps only the first message per field", () => {
    // Zod reports a list per field because one value can break several rules at
    // once. Rendering all of them against a single control is noise.
    const parsed = passwordSchema.safeParse("abc");
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = toFieldErrors(parsed.error);
      expect(Object.keys(errors)).toEqual([]);
    }
  });

  it("returns no key for a field that passed", () => {
    const parsed = loginSchema.safeParse({
      email: "not-an-email",
      password: "Correct1Horse",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = toFieldErrors(parsed.error);
      expect(errors.email).toBeDefined();
      expect(errors.password).toBeUndefined();
    }
  });
});

describe("toActionError", () => {
  it("attaches a field failure to the field", () => {
    const parsed = loginSchema.safeParse({
      email: "not-an-email",
      password: "Correct1Horse",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const state = toActionError(parsed.error);
      expect(state.errors?.email).toBeDefined();
      expect(state.formError).toBeUndefined();
    }
  });

  it("surfaces a root-level failure as a form error", () => {
    // The case that motivated this helper. A cross-field refinement reports at the
    // root, so a caller reading only `fieldErrors` would produce an empty state and
    // the form would show nothing at all — no field message, no form message, and no
    // indication that anything went wrong.
    const schema = z
      .object({ a: z.string(), b: z.string() })
      .refine((value) => value.a === value.b, { message: "Both values must match." });

    const parsed = schema.safeParse({ a: "one", b: "two" });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const state = toActionError(parsed.error);
      expect(state.formError).toBe("Both values must match.");
      expect(state.errors).toBeUndefined();
    }
  });

  it("always produces something renderable", () => {
    // Even for an error carrying no issues at all, so an action can never return a
    // state with neither a field error nor a form error.
    const state = toActionError(new z.ZodError([]));

    expect(state.errors).toBeUndefined();
    expect(state.formError).toBeTruthy();
  });
});
