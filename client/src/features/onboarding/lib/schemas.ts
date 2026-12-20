import { z } from "zod";

import { emailSchema, passwordSchema } from "@/features/auth/lib/schemas";
import { MAX_SLUG_LENGTH, describeSlugProblem, isSlugFormatValid } from "./slug";

/**
 * Input validation for self-service organization creation.
 *
 * ## The fields are dictated by the schema, not by the mockup
 *
 * The onboarding form could reasonably have collected a country, a currency, a
 * plan, a phone number and a job title. None of them are collected, because
 * `public.organizations` has exactly four columns the onboarding form has any
 * business writing — `name`, `slug`, `timezone`, and the `status`/`default_currency`
 * defaults — and inventing a column to fill a gap in a design is how a schema ends
 * up carrying data the product never reads.
 *
 * `status` and `default_currency` are left alone entirely. A new tenant is ACTIVE
 * and denominated in USD by default; those are not facts the person signing up
 * asserted, and a form that asked them to confirm them would be asking about
 * decisions the product has not yet given them a way to change.
 *
 * **Country is not collected.** `organizations` has no `country` column —
 * `branches.country` exists, but that is a property of a location, not of the
 * organization, and reading a branch column to populate an organization field would
 * be a category error. Adding the column was rejected: the onboarding form is not a
 * reason to change the schema, and the timezone already carries the one piece of
 * locale information the product actually needs for attendance.
 *
 * ## Every rule is enforced twice
 *
 * The client copy is here so the form can respond without a round trip. The
 * authoritative copy is inside the server action, and the database re-checks the
 * slug and the timezone in `provision_organization_with_owner` as well. Three
 * layers is not paranoia: this is a public, unauthenticated, abuse-prone endpoint,
 * and the layer that matters is always the one the caller can choose to skip.
 */

/**
 * Organization name.
 *
 * Length bounds are 2 to 120. The upper bound is this file's own decision — the
 * column is unbounded `text` — and it exists because the name is rendered in page
 * titles, the shell, and audit rows, and an unbounded value there is a layout and a
 * storage problem rather than a legitimate name. The lower bound matches
 * `organizations_name_not_blank`, which rejects only an empty or whitespace-only
 * string, so the extra character of strictness here is intentional rather than an
 * accident of mirroring.
 */
const organizationNameSchema = z
  .string()
  .trim()
  .min(2, "Enter your organization's name.")
  .max(120, "Organization names must be 120 characters or fewer.");

/**
 * The organization slug.
 *
 * Validated for shape only. Availability is a fact about the database and is checked
 * by the server action, which re-checks it immediately before provisioning — a
 * client-side "that one is free" would be a guess with a visible failure mode.
 */
const organizationSlugSchema = z
  .string()
  .min(1, "Enter the web address for your organization.")
  .max(MAX_SLUG_LENGTH, `Use ${MAX_SLUG_LENGTH} characters or fewer.`)
  // `superRefine` rather than chained `refine` calls so `describeSlugProblem` stays
  // the single place the wording lives. It is the same function the client uses for
  // inline feedback, which is what keeps the two from disagreeing about what is
  // wrong.
  .superRefine((value, ctx) => {
    if (isSlugFormatValid(value)) return;

    const problem = describeSlugProblem(value);
    if (problem) {
      ctx.addIssue({ code: "custom", message: problem });
    }
  });

/**
 * IANA timezone.
 *
 * The pattern matches `organizations_timezone_check` exactly, so a value that
 * passes here cannot be rejected at insert. The message is explicit about the
 * format because this is the one field where the expected answer is genuinely
 * non-obvious — people know their city, not their IANA zone name, and "a city name"
 * is not accepted.
 *
 * The value is never inferred from the browser. Attendance is interpreted in the
 * tenant's local time, and a timezone guessed from a locale string is a wrong
 * answer that would quietly shift every check-in boundary for the organization. The
 * form offers a list and asks; it does not guess.
 */
const timezoneSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)+$/,
    "Choose a timezone from the list, for example Europe/London.",
  );

/**
 * A person's name.
 *
 * The schema has no first/last split — `user_profiles` has a single `full_name`
 * column — but the form still collects two fields, because "First name" and "Last
 * name" are how people fill in a form about themselves, and asking one field for
 * both produces a value that cannot later be split. The join happens once, in the
 * action, where the storage shape is a database concern rather than a UI one.
 *
 * The bounds match the loosest sensible name rather than a real one. Deliberately
 * no "must look like a name" rule: scripts that are entirely valid names are not
 * Latin, and a validation rule that quietly assumes otherwise excludes people.
 */
const personNameSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter your ${label.toLowerCase()} name.`)
    .max(80, `${label} names must be 80 characters or fewer.`);

/**
 * Password confirmation.
 *
 * The `min(1)` is the whole rule. Whether the two fields match is a question about
 * *both* values, so it cannot be answered by a single-field schema and is handled by
 * the `.refine` on the enclosing objects instead — once on the account-step subset
 * and once on the whole submission, so validating a step and validating the
 * submission cannot disagree.
 */
const confirmPasswordSchema = z.string().min(1, "Confirm your password.");

/**
 * Every field of the submission, with no cross-field rule attached.
 *
 * Kept separate from {@link createOrganizationSchema} for a structural reason: Zod
 * does not allow `.pick()` on a schema that carries a refinement, so building the
 * per-step schemas as `.pick()`s of the refined whole throws at import time. That
 * failure is invisible to a type checker, because it lives in the runtime library
 * rather than in a type — it is caught by importing the module, not by reading it.
 * The object below is therefore the shared source of truth, and every other schema
 * in this file is derived from it.
 */
const createOrganizationFields = z.object({
  organizationName: organizationNameSchema,
  organizationSlug: organizationSlugSchema,
  timezone: timezoneSchema,

  firstName: personNameSchema("First"),
  lastName: personNameSchema("Last"),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: confirmPasswordSchema,
});

/**
 * The rule the field schemas cannot express: the two password fields must agree.
 *
 * Applied in each schema that contains both fields rather than once in a shared
 * place, because a cross-field refinement cannot be carried through a `.pick()`.
 * Re-stating a one-line predicate in two places is the smaller cost than the
 * alternative — a step schema that reports a mismatched password as valid and
 * defers the failure to submit.
 */
const passwordsMatch = (values: { password: string; confirmPassword: string }) =>
  values.password === values.confirmPassword;

// Not `as const`: Zod types `path` as a mutable `PropertyKey[]`, so a readonly tuple
// from `as const` is rejected at the call site. The type is written out instead, which
// is checked rather than inferred.
const PASSWORD_MISMATCH: { message: string; path: (string | number)[] } = {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
};

/**
 * The whole submission.
 *
 * One schema for both steps rather than one per step, because the two steps are two
 * views of a single submission: the client keeps step one's values in state and
 * submits one object, so a partial object cannot be submitted by a bug in the step
 * navigation. Step 1 and Step 2 each validate their own subset for inline feedback
 * via {@link organizationStepSchema} and {@link accountStepSchema}, which are
 * `.pick()`s of {@link createOrganizationFields} — so the subset schemas cannot drift
 * from the whole.
 */
export const createOrganizationSchema = createOrganizationFields.refine(passwordsMatch, {
  ...PASSWORD_MISMATCH,
});

/**
 * Step 1: the organization.
 *
 * A `.pick` of the shared field object, so step one cannot enforce different rules
 * for the name, the slug or the timezone than the submission as a whole. There is no
 * password in this subset, so no cross-field refinement is needed.
 */
export const organizationStepSchema = createOrganizationFields.pick({
  organizationName: true,
  organizationSlug: true,
  timezone: true,
});

/** Step 2: the owner account. Carries the same password-agreement rule as the whole. */
export const accountStepSchema = createOrganizationFields
  .pick({
    firstName: true,
    lastName: true,
    email: true,
    password: true,
    confirmPassword: true,
  })
  .refine(passwordsMatch, { ...PASSWORD_MISMATCH });

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type OrganizationStepInput = z.infer<typeof organizationStepSchema>;
export type AccountStepInput = z.infer<typeof accountStepSchema>;

/**
 * A hidden field no person fills in.
 *
 * Present in the schema and required to be empty, so a submission that arrives
 * complete is rejected before any work begins. Bots fill every field they find; a
 * required-but-must-be-blank field is the cheapest signal available without a
 * third-party service, and it costs one hidden input.
 *
 * Named for what it is rather than for a honeypot, because the code should be
 * readable: a future maintainer who does not know the term should still be able to
 * see what it does.
 */
export const hiddenFieldName = "organization_website_confirm";

export const createOrganizationFormSchema = createOrganizationSchema.extend({
  [hiddenFieldName]: z.string().max(0, "This submission was rejected."),
});

/** The raw string keys the server action reads off a `FormData`. */
export const CREATE_ORGANIZATION_FIELDS = {
  organizationName: "organizationName",
  organizationSlug: "organizationSlug",
  timezone: "timezone",
  firstName: "firstName",
  lastName: "lastName",
  email: "email",
  password: "password",
  confirmPassword: "confirmPassword",
  [hiddenFieldName]: hiddenFieldName,
} as const;

/**
 * The wording for a slug that is already claimed.
 *
 * Lives here rather than in the server action because a `"use server"` module may
 * only export async functions — Next rejects any other export at build time — and
 * because the form and the action have to say the same thing. If the form phrased
 * this itself, the two copies would eventually differ and the person would be shown
 * a different error on submit than the one they had just been given.
 *
 * It is safe to state this precisely. A slug is a public URL: anybody can discover
 * whether one is taken simply by requesting it, so confirming it discloses nothing
 * that was not already public. The email case next to it is the opposite and is
 * reported neutrally.
 */
export const SLUG_TAKEN_MESSAGE = "That organization URL is already in use. Try another name.";
