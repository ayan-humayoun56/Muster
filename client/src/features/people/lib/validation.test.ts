import { describe, expect, it } from "vitest";

import { readRowId } from "./validation";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

/**
 * A version 4 uuid, which is what `gen_random_uuid()` returns.
 *
 * Not `eeeeeeee-0000-0000-0000-000000000004` as used in the pgTAP fixtures: that
 * has a version nibble of 0, which Postgres accepts but zod rejects. A reminder
 * that the two layers disagree about what a uuid is, and that the stricter one is
 * the one a submitted id has to satisfy.
 */
const VALID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

describe("readRowId", () => {
  it("accepts a well-formed uuid", () => {
    const result = readRowId(form({ id: VALID }), "employee");

    expect(result).toEqual({ ok: true, id: VALID });
  });

  it("reads a field other than `id` when the form names it differently", () => {
    const result = readRowId(form({ employeeId: VALID }), "employee", "employeeId");

    expect(result).toEqual({ ok: true, id: VALID });
  });

  /**
   * The reason this is a uuid check and not a presence check.
   *
   * The id is used twice: as an `.eq()` filter on the write, and afterwards by
   * `employeeRoute` when revalidating. That helper throws on a non-uuid, so a
   * malformed id would fail *after* the write had been committed — a 500 shown
   * for a change that had actually saved, with no way for the person to tell that
   * from a genuine failure.
   */
  it("rejects a malformed id before any write is attempted", () => {
    const result = readRowId(form({ id: "not-a-uuid" }), "employee");

    expect(result.ok).toBe(false);
  });

  it.each([
    ["empty", ""],
    ["a slug", "alpha-dental"],
    ["a sql fragment", "1; delete from employees --"],
    ["a uuid with trailing space", `${VALID} `],
    ["a uuid prefix", VALID.slice(0, 18)],
  ])("rejects %s", (_label, value) => {
    expect(readRowId(form({ id: value }), "employee").ok).toBe(false);
  });

  it("reports a missing id as not_found rather than a validation failure", () => {
    const result = readRowId(form({}), "employee");

    expect(result).toEqual({
      ok: false,
      // Nothing about the person's form was wrong — the row cannot be addressed.
      // Claiming the form was invalid would send them hunting a typo that is not
      // there, so this is deliberately not `validation`.
      error: { kind: "not_found", message: "That employee could not be identified." },
    });
  });

  it("names the subject the caller was working on", () => {
    const branch = readRowId(form({ id: "nope" }), "branch");
    const department = readRowId(form({ id: "nope" }), "department");

    expect(branch.ok).toBe(false);
    expect(department.ok).toBe(false);
    if (!branch.ok && !department.ok) {
      expect(branch.error.message).toBe("That branch could not be identified.");
      expect(department.error.message).toBe("That department could not be identified.");
    }
  });

  it("never leaks the submitted value into the message", () => {
    const result = readRowId(form({ id: "'; drop table employees; --" }), "employee");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).not.toContain("drop table");
    }
  });
});
