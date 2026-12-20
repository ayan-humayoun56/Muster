import { z } from "zod";

import type { ActionError } from "@/features/people/lib/errors";
import type { EmployeeListQuery } from "@/features/people/types";

/**
 * Input validation for organization, branch, department and employee writes.
 *
 * ## The rule this file exists to enforce
 *
 * Nothing here accepts `organization_id`, `user_id`, `role` or an acting
 * employee id. Those are not form fields a browser is allowed to send, so they
 * are not fields the server reads. Omitting them from the schema is the point:
 * a schema that accepted `organization_id` would make a cross-tenant write look
 * like a supported operation, and `organizationId` in an action body is a bug
 * that type-checks.
 *
 * The four ids that *are* accepted — `branchId`, `departmentId`,
 * `managerEmployeeId` and the `id` of the row being edited — are relationships
 * *within* one organization. Each is re-checked against the tenant by
 * `features/people/lib/relationships.ts` before it reaches the database, because
 * "is a plausible uuid" and "belongs to this organization" are different claims.
 *
 * ## Why these are plain Zod schemas and not React Hook Form resolvers
 *
 * The same schema runs in the browser for immediate feedback and again in the
 * server action as the actual control. A form-specific resolver would be a second
 * definition of the same rules, and the two would drift.
 */

/** Trims, then collapses an empty string to `undefined` so optional means absent. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional();

/**
 * A code, matching `branches_code_format_check` and `departments_code_format_check`.
 *
 * The database pattern is `^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$`, and this repeats it
 * exactly. A stricter client would reject codes the database permits, which reads
 * as a bug; a looser one would fail at the constraint with an opaque message.
 */
const codeSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/,
    "Use letters, numbers, hyphens or underscores, starting with a letter or number.",
  );

/**
 * A uuid.
 *
 * `.uuid()` is not decoration: it means a non-uuid arriving in a payload is
 * rejected with a validation message rather than reaching Postgres and coming
 * back as a `22P02` that would have to be translated for a user.
 */
const uuidSchema = z.string().uuid("That is not a valid identifier.");

/**
 * An IANA timezone name.
 *
 * Matches `branches_timezone_check` and `organizations_timezone_check`:
 * `Area/Location`. Requiring the slash is deliberate — a bare `UTC` is valid in
 * practice but the column's constraint rejects it, and validating against the
 * actual constraint keeps the client and the database in agreement.
 */
const timezoneSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)+$/,
    "Use an IANA timezone such as Asia/Karachi.",
  );

/** An employee number, matching `employees_number_format_check`. */
const employeeNumberSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/,
    "Use letters, numbers, hyphens or underscores, starting with a letter or number.",
  );

/** A BCP 47 language tag, matching `organizations_locale_format_check`. */
const localeSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z]{2,3}(-[A-Za-z]{4})?(-([A-Za-z]{2}|[0-9]{3}))?(-[A-Za-z0-9]{2,8})*$/,
    "Use a language tag such as en or en-GB.",
  );

/** A date in `YYYY-MM-DD`, verified as a real calendar date. */
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker to enter a date.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, "That is not a real date.");

/* -------------------------------------------------------------------------
 * Organization
 * ------------------------------------------------------------------------- */

export const organizationProfileSchema = z.object({
  name: z.string().trim().min(1, "Enter the organization's name.").max(120),
  slug: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(63, "Use 63 characters or fewer.")
    // `organizations_slug_format_check`
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  description: optionalText(2000, "The description"),
  timezone: timezoneSchema,
  locale: localeSchema.optional(),
  defaultCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a three-letter currency code such as PKR."),
});

export type OrganizationProfileInput = z.infer<typeof organizationProfileSchema>;

/* -------------------------------------------------------------------------
 * Branches
 * ------------------------------------------------------------------------- */

export const branchSchema = z.object({
  name: z.string().trim().min(1, "Enter a branch name.").max(120),
  code: codeSchema.optional(),
  address: optionalText(200, "The address"),
  city: optionalText(80, "The city"),
  country: optionalText(80, "The country"),
  timezone: timezoneSchema.optional(),
  isActive: z.boolean(),
});

export type BranchInput = z.infer<typeof branchSchema>;

/* -------------------------------------------------------------------------
 * Departments
 * ------------------------------------------------------------------------- */

export const departmentSchema = z.object({
  name: z.string().trim().min(1, "Enter a department name.").max(120),
  code: codeSchema.optional(),
  description: optionalText(500, "The description"),
  branchId: uuidSchema.nullable().optional(),
  isActive: z.boolean(),
});

export type DepartmentInput = z.infer<typeof departmentSchema>;

/* -------------------------------------------------------------------------
 * Employees
 * ------------------------------------------------------------------------- */

const employmentStatusSchema = z.enum([
  "ACTIVE",
  "ON_LEAVE",
  "SUSPENDED",
  "INACTIVE",
  "TERMINATED",
]);

/**
 * The employee form.
 *
 * A single object rather than separate create and edit schemas, so a field cannot
 * exist on one and not the other. The two differ in what the action does, not in
 * what the person is asked for.
 *
 * `terminationDate` is `.superRefine`d against the status rather than being
 * independently optional, because the database couples them in both directions:
 *
 *     check ((employment_status = 'TERMINATED') = (termination_date is not null))
 *
 * A form that let someone set one without the other would produce a save that
 * fails with a constraint error the user cannot act on.
 */
export const employeeSchema = z
  .object({
    firstName: z.string().trim().min(1, "Enter a first name.").max(80),
    lastName: z.string().trim().min(1, "Enter a last name.").max(80),
    employeeNumber: employeeNumberSchema,
    email: z
      .string()
      .trim()
      // Matches `employees_email_format_check`.
      .regex(
        /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
        "Enter a valid email address.",
      )
      .optional(),
    phone: optionalText(40, "The phone number"),
    jobTitle: optionalText(120, "The job title"),
    branchId: uuidSchema.nullable().optional(),
    departmentId: uuidSchema.nullable().optional(),
    managerEmployeeId: uuidSchema.nullable().optional(),
    hireDate: dateSchema,
    employmentStatus: employmentStatusSchema,
    terminationDate: dateSchema.nullable().optional(),
  })
  .superRefine((value, ctx) => {
    const isTerminated = value.employmentStatus === "TERMINATED";
    const hasTerminationDate = value.terminationDate !== undefined && value.terminationDate !== null;

    if (isTerminated && !hasTerminationDate) {
      ctx.addIssue({
        code: "custom",
        path: ["terminationDate"],
        message: "A termination date is required to end employment.",
      });
    }

    if (!isTerminated && hasTerminationDate) {
      ctx.addIssue({
        code: "custom",
        path: ["terminationDate"],
        message: "Clear the termination date unless employment has ended.",
      });
    }

    if (value.hireDate && value.terminationDate && value.terminationDate < value.hireDate) {
      ctx.addIssue({
        code: "custom",
        path: ["terminationDate"],
        message: "The termination date cannot be before the hire date.",
      });
    }
  });

export type EmployeeInput = z.infer<typeof employeeSchema>;

/* -------------------------------------------------------------------------
 * Role assignment
 * ------------------------------------------------------------------------- */

/**
 * Roles a member may be given through the interface.
 *
 * `PLATFORM_SUPER_ADMIN` is absent, and that is a security decision rather than an
 * omission. The role string alone grants nothing — the database requires a
 * matching `platform_admins` row that has no INSERT policy at all — but offering
 * it in an organization admin's role picker would suggest that a tenant
 * administrator can grant platform access, which is exactly the belief that leads
 * to escalation attempts. Platform scope is provisioned out of band.
 */
export const ASSIGNABLE_ROLES = ["ORGANIZATION_ADMIN", "HR_ADMIN", "MANAGER", "EMPLOYEE"] as const;

export const roleAssignmentSchema = z.object({
  employeeId: uuidSchema,
  role: z.enum(ASSIGNABLE_ROLES),
});

export type RoleAssignmentInput = z.infer<typeof roleAssignmentSchema>;

/* -------------------------------------------------------------------------
 * Parsing list filters out of the URL
 * ------------------------------------------------------------------------- */

const listStatusSchema = z.enum([
  "ALL",
  "ACTIVE",
  "ON_LEAVE",
  "SUSPENDED",
  "INACTIVE",
  "TERMINATED",
]);

/**
 * Read a search-parameter bag into a validated {@link EmployeeListQuery}.
 *
 * Every field comes from the URL, which means every field is attacker-controlled.
 * The alternative — reading `searchParams.get("page")` and trusting the result —
 * is how a page parameter becomes `NaN` and a limit becomes `999999`.
 *
 * Unknown values fall back to the default rather than erroring: a stale bookmark
 * or a truncated URL should show the list, not an error page.
 */
export function parseEmployeeListQuery(
  params: Record<string, string | string[] | undefined>,
): EmployeeListQuery {
  const one = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const pageSize = clampPageSize(one("pageSize"));
  const page = Math.max(1, toPositiveInt(one("page"), 1));

  return {
    search: (one("search") ?? "").trim().slice(0, 120),
    status: listStatusSchema.catch("ALL").parse(one("status") ?? "ALL"),
    branchId: parseOptionalUuid(one("branchId")),
    departmentId: parseOptionalUuid(one("departmentId")),
    managerId: parseOptionalUuid(one("managerId")),
    includeArchived: one("includeArchived") === "true",
    sort: z.enum(["name", "joined", "number"]).catch("name").parse(one("sort") ?? "name"),
    direction: z.enum(["asc", "desc"]).catch("asc").parse(one("direction") ?? "asc"),
    page,
    pageSize,
  };
}

function toPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * A hard ceiling on page size.
 *
 * Not a performance setting: a `pageSize` of 100000 in a URL would otherwise ask
 * the server to return the entire workforce as one response, and the endpoint that
 * honours it is reachable by anyone with `employees.view`.
 */
const MAX_PAGE_SIZE = 100;

function clampPageSize(value: string | undefined): number {
  const parsed = toPositiveInt(value, 25);
  return Math.min(parsed, MAX_PAGE_SIZE);
}

function parseOptionalUuid(value: string | undefined): string | null {
  const parsed = uuidSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * The id of the row a form is acting on.
 *
 * Validated as a uuid, not merely checked for presence, and the reason is
 * ordering rather than tidiness. The id is used twice: as an `.eq()` filter on the
 * write, and afterwards by the route builders when revalidating. Those helpers
 * throw on anything that is not a uuid — so a malformed id that reached them
 * would fail *after* the write had already been committed, and the person would
 * be shown a 500 for a change that had in fact saved. Rejecting it here means the
 * write never happens at all.
 *
 * A missing id and a malformed id report the same way, and `not_found` rather than
 * `validation`: nothing about the person's form was wrong, the row simply cannot
 * be addressed. Claiming the form was invalid would send them looking for a typo
 * that is not there.
 */
export type RowIdResult =
  | { ok: true; id: string }
  | { ok: false; error: ActionError };

export function readRowId(
  formData: FormData,
  subject: string,
  field = "id",
): RowIdResult {
  const parsed = uuidSchema.safeParse(formData.get(field));

  if (!parsed.success) {
    return {
      ok: false,
      error: { kind: "not_found", message: `That ${subject} could not be identified.` },
    };
  }

  return { ok: true, id: parsed.data };
}
