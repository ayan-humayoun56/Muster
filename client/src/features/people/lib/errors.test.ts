import { describe, expect, it, vi } from "vitest";
import { PeopleActionError, queryFailure, rethrow, toActionError } from "./errors";

/**
 * The shape PostgREST returns for a failed statement. `code` is the SQLSTATE,
 * `constraint` names the rule that fired, and `message` is the prose Postgres
 * produced — developer-facing, and never safe to show a user.
 */
function pgError(code: string, constraint: string | null, message: string) {
  return { code, constraint, message, details: null, hint: null };
}

describe("toActionError", () => {
  it("names the field and the rule for a duplicate branch code", () => {
    const result = toActionError(
      pgError("23505", "branches_org_code_key", "duplicate key value violates unique constraint"),
      "createBranch",
    );

    expect(result.kind).toBe("conflict");
    expect(result.fieldErrors).toEqual({
      code: "That branch code is already in use in this organization.",
    });
  });

  it("falls back to a generic conflict for a constraint it does not know", () => {
    const result = toActionError(
      pgError("23505", "some_future_unique_key", "duplicate key value violates unique constraint"),
      "createBranch",
    );

    expect(result.kind).toBe("conflict");
    // Deliberately not naming the constraint: the message would be a guess.
    expect(result.message).toBe("That value is already in use.");
    expect(result.fieldErrors).toBeUndefined();
  });

  it("attributes a cross-tenant branch to the branch field", () => {
    const result = toActionError(
      pgError("23503", "employees_branch_fkey", "insert or update violates foreign key"),
      "updateEmployee",
    );

    expect(result.kind).toBe("validation");
    expect(result.fieldErrors).toHaveProperty("branchId");
  });

  it("treats an RLS policy violation as an authorization decision, not a fault", () => {
    const result = toActionError(
      { code: "42501", message: 'new row violates row-level security policy for table "branches"' },
      "createBranch",
    );

    expect(result.kind).toBe("unauthorized");
  });

  it("recognises an RLS denial that arrived with an unhelpful code", () => {
    const result = toActionError(
      { code: "PGRST301", message: 'new row violates row-level security policy for table "employees"' },
      "createEmployee",
    );

    expect(result.kind).toBe("unauthorized");
  });

  it("reports anything unrecognised as internal without leaking the message", () => {
    const result = toActionError(
      pgError("08006", null, "connection to server at 10.0.0.4 port 5432 failed"),
      "listEmployees",
    );

    expect(result.kind).toBe("internal");
    // The address must not survive into anything a form could render.
    expect(result.message).not.toContain("10.0.0.4");
  });
});

describe("rethrow", () => {
  /**
   * The regression this test is for.
   *
   * The actions used to translate at the throw site:
   *
   *     if (error) throw toActionError(error, "createBranch");
   *
   * `toActionError` returns a plain object, so the enclosing `catch` received an
   * object with no `code` and no policy name in its message. That classified as
   * `internal` and showed "Something went wrong saving that" to a person who had
   * typed a duplicate branch code.
   *
   * The shape asserted below is the one every action now has: translate once, in
   * the single `catch` at the boundary.
   */
  it("preserves the classification through the action boundary", () => {
    const raw = pgError("23505", "branches_org_code_key", "duplicate key value violates unique constraint");

    const classifyAtTheBoundary = (rawError: unknown): ReturnType<typeof toActionError> => {
      try {
        if (rawError) rethrow(rawError);
        return { kind: "internal", message: "unreachable" };
      } catch (error) {
        return toActionError(error, "createBranch");
      }
    };

    expect(classifyAtTheBoundary(raw).kind).toBe("conflict");
  });

  it("throws the value it is given, unchanged", () => {
    const raw = pgError("23503", "employees_branch_fkey", "violates foreign key");

    expect(() => rethrow(raw)).toThrowError();
    try {
      rethrow(raw);
    } catch (thrown) {
      expect(thrown).toBe(raw);
    }
  });
});

describe("queryFailure", () => {
  it("throws an Error a server component can surface without leaking database detail", () => {
    try {
      queryFailure(
        pgError("23505", "employees_org_number_key", "duplicate key value violates unique constraint"),
        "listEmployees",
      );
      expect.unreachable("queryFailure must throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).name).toBe("PeopleQueryError");
      expect((error as Error).message).toBe(
        "That employee number is already in use in this organization.",
      );
      // The raw Postgres prose must not be what an error boundary renders.
      expect((error as Error).message).not.toContain("duplicate key value");
    }
  });

  it("carries the classification without carrying the database detail", () => {
    try {
      queryFailure(
        pgError("42501", "employees_select", "permission denied for table employees"),
        "listEmployees",
      );
      expect.unreachable("queryFailure must throw");
    } catch (error) {
      // The message is safe to render and the `kind` still says what happened, so
      // a caller that can do better than the generic boundary has something to work
      // with. Losing this would make a refused read and a lost connection read the
      // same to anything catching the throw.
      expect((error as { kind?: unknown }).kind).toBe("unauthorized");
      expect((error as Error).message).not.toContain("permission denied");
    }
  });

  it("still logs the technical detail once, with context", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      queryFailure({ code: "08006", message: "connection refused" }, "listBranches");
    } catch {
      // expected
    }

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toBe("[people] listBranches failed (08006)");

    spy.mockRestore();
  });
});

describe("PeopleActionError", () => {
  it("survives classification with its field errors intact", () => {
    const result = toActionError(
      new PeopleActionError("validation", "Check the highlighted fields.", {
        code: "Required",
      }),
      "createBranch",
    );

    expect(result).toEqual({
      kind: "validation",
      message: "Check the highlighted fields.",
      fieldErrors: { code: "Required" },
    });
  });
});
