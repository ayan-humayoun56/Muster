/**
 * Translating Postgres and Supabase failures into something a person can act on.
 *
 * ## The two rules
 *
 * **Never show a raw database error.** `error.message` from PostgREST can carry
 * column names, constraint names, ids and occasionally a fragment of a value. It
 * is written for a developer reading a terminal. Everything returned from a Server
 * Action goes through `toActionError`.
 *
 * **Never guess at a cause.** A write can fail because the user is not permitted,
 * because a value collides, or because the database was unreachable. Only two of
 * those are worth a specific message. Everything else is one honest sentence, and
 * the technical detail goes to the log with the request's identifiers attached.
 */

/** The failure classes the people actions distinguish. */
export type PeopleErrorKind =
  | "validation"
  | "unauthorized"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "external"
  | "internal";

/** A failure safe to hand back to a form. */
export type ActionError = {
  kind: PeopleErrorKind;
  /** A sentence written for the person who submitted the form. */
  message: string;
  /** Field-level messages, keyed by form field name. */
  fieldErrors?: Record<string, string>;
};

/** The thrown shape a Server Action catches and converts. */
export class PeopleActionError extends Error {
  readonly kind: PeopleErrorKind;
  readonly fieldErrors?: Record<string, string>;

  constructor(kind: PeopleErrorKind, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "PeopleActionError";
    this.kind = kind;
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Postgres error codes worth distinguishing.
 *
 * Only codes with a specific, correct user-facing action are listed. `23505` is
 * included because "that code is already taken" is the single most common failure
 * in this module, and the constraint name is what tells us *which* uniqueness rule
 * was hit — so the message can name the field rather than guessing.
 */
const PG_UNIQUE_VIOLATION = "23505";
const PG_FOREIGN_KEY_VIOLATION = "23503";
const PG_CHECK_VIOLATION = "23514";
const PG_NOT_NULL_VIOLATION = "23502";
const PG_INSUFFICIENT_PRIVILEGE = "42501";
const PG_INVALID_TEXT_REPRESENTATION = "22P02";

type PgLikeError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  constraint?: string | null;
};

/**
 * The user-facing message for a constraint name.
 *
 * Keyed by constraint rather than matched loosely, because guessing from an error
 * string is how "something went wrong" gets shown to a person who typed a duplicate
 * code. An unmapped constraint deliberately falls through to the generic message.
 */
const CONSTRAINT_MESSAGES: Record<string, { field: string; message: string }> = {
  branches_org_code_key: {
    field: "code",
    message: "That branch code is already in use in this organization.",
  },
  departments_org_code_key: {
    field: "code",
    message: "That department code is already in use in this organization.",
  },
  employees_org_number_key: {
    field: "employeeNumber",
    message: "That employee number is already in use in this organization.",
  },
  organizations_slug_key: {
    field: "slug",
    message: "That web address is already taken by another organization.",
  },
  departments_branch_fkey: {
    field: "branchId",
    message: "That branch is not in this organization.",
  },
  employees_branch_fkey: {
    field: "branchId",
    message: "That branch is not in this organization.",
  },
  employees_department_fkey: {
    field: "departmentId",
    message: "That department is not in this organization.",
  },
  employees_manager_fkey: {
    field: "managerEmployeeId",
    message: "That manager is not in this organization.",
  },
};

/**
 * Classify a thrown value into something presentable.
 *
 * RLS violations surface as a *permission* error or as a policy violation depending
 * on the statement, so both are recognised. Either way the user is told the action
 * was refused rather than that the database complained: an RLS denial is an
 * authorization decision, and describing it as a technical fault would be both
 * wrong and mildly alarming.
 */
export function toActionError(error: unknown, context: string): ActionError {
  if (error instanceof PeopleActionError) {
    return {
      kind: error.kind,
      message: error.message,
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
    };
  }

  if (isPgLikeError(error)) {
    const code = error.code ?? "";

    if (code === PG_UNIQUE_VIOLATION) {
      const constraint = error.constraint ?? "";
      const mapped = CONSTRAINT_MESSAGES[constraint];
      if (mapped) {
        return {
          kind: "conflict",
          message: mapped.message,
          fieldErrors: { [mapped.field]: mapped.message },
        };
      }
      return { kind: "conflict", message: "That value is already in use." };
    }

    if (code === PG_FOREIGN_KEY_VIOLATION) {
      const mapped = error.constraint ? CONSTRAINT_MESSAGES[error.constraint] : undefined;
      return {
        kind: "validation",
        message: mapped?.message ?? "That selection refers to something that no longer exists.",
        ...(mapped ? { fieldErrors: { [mapped.field]: mapped.message } } : {}),
      };
    }

    if (code === PG_CHECK_VIOLATION) {
      return { kind: "validation", message: "One of these values is not valid." };
    }

    if (code === PG_NOT_NULL_VIOLATION) {
      return { kind: "validation", message: "A required field was left empty." };
    }

    if (code === PG_INSUFFICIENT_PRIVILEGE) {
      return {
        kind: "unauthorized",
        message: "You do not have permission to do that.",
      };
    }

    if (code === PG_INVALID_TEXT_REPRESENTATION) {
      return { kind: "validation", message: "One of these values is not valid." };
    }
  }

  // A message that names a policy is an RLS denial, whatever the code was.
  const message = typeof error === "object" && error && "message" in error
    ? String((error as { message: unknown }).message)
    : "";

  if (message.includes("row-level security")) {
    return {
      kind: "unauthorized",
      message: "You do not have permission to do that.",
    };
  }

  // Network and PostgREST fetch failures arrive as a TypeError with no useful
  // shape. Anything left here is logged with `context` and reported generically,
  // because the alternative is a stack trace in a form.
  logInternal(context, error);

  return {
    kind: "internal",
    message: "Something went wrong saving that. Please try again.",
  };
}

/**
 * Rethrow a raw failure so that a single `catch` at the action boundary
 * classifies it exactly once.
 *
 * The rule this exists to enforce: inside a `try`, write `if (error) throw error`.
 * Do not translate at the throw site. `toActionError` returns a plain object, so
 * throwing it discards the classification and the enclosing `catch` sees an
 * object with no `code` and no policy name in its message — which classifies as
 * `internal`, logs the failure, and shows "Something went wrong" to a person who
 * in fact typed a duplicate branch code. Translating on the way out is the only
 * place the raw error still exists to be classified.
 */
export function rethrow(error: unknown): never {
  throw error;
}

/**
 * Convert a read failure into a throw that is safe to let reach an error boundary.
 *
 * Server components cannot return an `ActionResult`, so a failed query has to
 * throw. Throwing the PostgREST error itself would put column names, constraint
 * names and ids into the error boundary's message, which is the first rule in
 * this module. `toActionError` is applied here to reduce the failure to a safe
 * sentence; the `kind` travels on the Error so a caller that can do better with
 * it still can.
 */
export function queryFailure(error: unknown, context: string): never {
  const mapped = toActionError(error, context);
  const failure = new Error(mapped.message);
  failure.name = "PeopleQueryError";

  // The classification travels with the throw. Without it a caller that catches
  // this has only the safe sentence, and "this was a conflict" and "this was an
  // authorization refusal" become indistinguishable — which is the same loss the
  // message redaction was avoiding, one level up. Typed as a named property rather
  // than a subclass because the name is what an error boundary and a log line
  // already read, and a second class identity would mean teaching both about it.
  Object.defineProperty(failure, "kind", {
    value: mapped.kind,
    enumerable: false,
    writable: false,
  });

  throw failure;
}

function isPgLikeError(error: unknown): error is PgLikeError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  );
}

/**
 * Record the technical detail server-side.
 *
 * Deliberately not `console.error(error)`. A PostgREST error object can hold the
 * failing query and its parameter values, and for this module those parameters
 * include employee names, email addresses and phone numbers. Only the action name
 * and the Postgres error code are recorded — both are enough to correlate with a
 * traceback taken at the call site, and neither can disclose workforce data.
 */
function logInternal(context: string, error: unknown): void {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "no code";

  console.error(`[people] ${context} failed (${code})`);
}
