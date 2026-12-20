import { z } from "zod";

/**
 * Input validation for the authentication forms.
 *
 * ## Why every credential is validated twice
 *
 * Client-side validation is a courtesy — it saves a user a round trip and gives
 * immediate feedback. It is not a control. Anything a browser can run, an
 * attacker can run differently, so each schema is applied again inside the
 * Server Action that receives the submission. The copy here exists for
 * responsiveness; the copy in the action is the one that matters.
 *
 * ## What is deliberately absent
 *
 * No schema anywhere in this file mentions organization, employee or role. Those
 * are resolved from the authenticated session by Row Level Security, and a schema
 * that accepted them would imply they were inputs. They are not.
 */

/**
 * Minimum password length.
 *
 * Matches `[auth] minimum_password_length` in `backend/supabase/config.toml`, so
 * the client and the auth server agree. A stricter client than the server would
 * reject a password the server would have accepted, which reads as a bug;
 * a looser one would fail late with an opaque error.
 */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Password policy.
 *
 * `lower_upper_letters_digits` mirrors the same key in `config.toml`. A strength
 * meter was deliberately not added: it is decoration, it cannot be trusted to
 * predict server acceptance, and it pushes users towards predictable substitutions
 * without meaningfully improving a password.
 */
export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
  // 72 bytes is bcrypt's limit. Supabase hashes with bcrypt, so a longer password
  // is silently truncated rather than rejected — meaning the last characters the
  // user believes are protecting the account are not. Refusing it here is the only
  // way to tell them.
  .max(72, "Passwords must be 72 characters or fewer.")
  .regex(/[a-z]/, "Include a lowercase letter.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a number.");

/**
 * Email, normalised the way the auth server expects.
 *
 * Trimmed and lowercased so a stray capital or trailing space does not produce a
 * confusing "invalid credentials" for an address that is perfectly valid. The
 * server performs its own normalisation; this only avoids the round trip.
 *
 * Built as a base string check piped into the email format check rather than
 * `.email().max()`: the length limit belongs to the address, and putting it on the
 * outer schema keeps the two rules independent.
 */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .email("Enter a valid email address.")
      .max(254, "Email addresses must be 254 characters or fewer."),
  );

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
  /**
   * Where to go after signing in.
   *
   * Validated as an optional string only. It is a *hint about a path*, and the
   * action that consumes it re-checks that it is a same-origin absolute path
   * before using it — see `sanitizeRedirectTarget`. Never treat this value as a
   * destination without that second check.
   */
  redirectTo: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** The state every auth form action returns. */
export type AuthActionState = {
  /**
   * A field-level error keyed by input name.
   *
   * Keyed rather than a single message so the message can be attached to the
   * field that caused it, which is what lets the control be marked
   * `aria-invalid` and the error be associated with it for a screen reader.
   */
  errors?: Partial<Record<string, string>>;
  /** A form-level error not attributable to one field. */
  formError?: string;
  /** Whether the form has completed successfully. */
  success?: boolean;
} & Record<string, unknown>;

/**
 * Flatten a Zod failure into the field-error shape the forms render.
 *
 * Zod reports a list of messages per field, because a value can break several
 * rules at once — a four-character password is simultaneously too short, missing
 * an uppercase letter and missing a digit. Rendering all three against one control
 * is noise, so the first is used: it is the one describing the most fundamental
 * problem, and it is stable because schema order is declaration order.
 *
 * Centralised so every action produces the same shape. A form that expects
 * `string[]` in one place and `string` in another is a bug waiting to surface as
 * a rendered `[object Object]`.
 */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  // Annotated rather than inferred: on an untyped `ZodError` the flattened shape
  // degrades to `{}`, so the index access below would be an implicit `any`.
  const flattened: Record<string, string[] | undefined> = error.flatten().fieldErrors;

  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(flattened)) {
    const first = messages?.[0];
    if (first) result[field] = first;
  }

  return result;
}

/**
 * Turn a Zod failure into the state an auth form action returns.
 *
 * ## Why this exists rather than the actions calling `toFieldErrors` directly
 *
 * `error.flatten()` separates issues into `fieldErrors` and a `formErrors` list. A
 * caller that only reads `fieldErrors` silently discards every root-level issue — a
 * failure of a cross-field refinement, or a check on the schema as a whole.
 *
 * The consequence would be a form that shows *no* error at all. The user corrects
 * nothing, presses submit again, gets the same silence, and concludes the form is
 * broken. Root issues are mapped to `formError` here so there is exactly one way to
 * convert a validation failure, and it cannot drop half of them.
 */
export function toActionError(error: z.ZodError): AuthActionState {
  const errors = toFieldErrors(error);
  if (Object.keys(errors).length > 0) return { errors };

  const [firstRootIssue] = error.issues;
  if (!firstRootIssue) return { formError: "Check the form and try again." };

  return { formError: firstRootIssue.message };
}
