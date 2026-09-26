import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { hasPermission, resolvePermissions } from "@/features/authorization";
import { PERMISSIONS } from "@/features/authorization/lib/permissions";

/**
 * Keeps `docs/permissions.md` honest about the code.
 *
 * ## Why a test is needed
 *
 * The published matrix is the thing a reader, an administrator and an auditor will
 * believe. It is also a table of 33 × 5 hand-transcribed cells, and nothing in the
 * build notices when a permission is added, removed or moved between roles. The
 * document then describes a system that no longer exists, which is worse than
 * having no matrix at all: it is confidently wrong, and the people least able to
 * check it are the ones who read it.
 *
 * A type checker cannot help. `ROLE_PERMISSIONS` and a markdown table are unrelated
 * types.
 *
 * The table is therefore parsed and compared cell by cell. A change to a role that
 * is not reflected in the document fails here, at the same commit, rather than being
 * discovered by someone who trusted it.
 */

const docPath = fileURLToPath(
  new URL("../../../../docs/permissions.md", import.meta.url),
);

const doc = readFileSync(docPath, "utf8");

/** The roles in the order the document's table columns present them. */
const COLUMNS = [
  "EMPLOYEE",
  "MANAGER",
  "HR_ADMIN",
  "ORGANIZATION_ADMIN",
  "PLATFORM_SUPER_ADMIN",
] as const;

/**
 * The rows of the matrix table, as `permission -> which columns are marked`.
 *
 * Read from the document rather than hardcoded, so a permission added to the table
 * is checked too — a test that only verifies the rows it already knows about would
 * pass on a table missing half its entries.
 */
function documentedMatrix(): Map<string, Set<string>> {
  const rows = new Map<string, Set<string>>();

  for (const line of doc.split("\n")) {
    // A matrix row is a code-formatted permission followed by five cells.
    // `_` is part of the pattern because the scoped permissions are named
    // `*.view_self`, `*.view_team` and `*.view_all`. Without it those rows silently
    // fail to parse, the table looks smaller than it is, and every comparison below
    // quietly passes over the rows it was supposed to check.
    const match = /^\|\s*`([a-z][a-z._]*)`\s*\|(.+)\|\s*$/.exec(line);
    if (!match?.[1]) continue;

    const cells = (match[2] ?? "").split("|").map((cell) => cell.trim());
    const granted = new Set<string>();

    for (const [index, role] of COLUMNS.entries()) {
      if (cells[index] === "✓") granted.add(role);
    }

    rows.set(match[1], granted);
  }

  return rows;
}

describe("the published permission matrix", () => {
  const documented = documentedMatrix();

  it("lists every permission the system defines", () => {
    // A permission added to the code and not to the document is the primary way this
    // table goes stale, and it is invisible in review because both changes look
    // correct on their own.
    for (const permission of PERMISSIONS) {
      expect(
        documented.has(permission),
        `${permission} is defined in code but absent from docs/permissions.md`,
      ).toBe(true);
    }
  });

  it("lists nothing the system does not define", () => {
    // The other direction: a removed or renamed permission left behind in the
    // document, describing a capability that no longer exists.
    const known = new Set<string>(PERMISSIONS);

    for (const permission of documented.keys()) {
      expect(
        known.has(permission),
        `${permission} is documented but no longer defined in code`,
      ).toBe(true);
    }
  });

  it.each(COLUMNS)("matches the code for %s", (role) => {
    // The platform role is the one exception, and for a stated reason: it is granted
    // every permission by `ALL_PERMISSIONS`, and the table's final column is
    // therefore all ticks by construction. Asserting that keeps the exemption
    // explicit instead of leaving a reader to wonder why it is not checked.
    const resolved = resolvePermissions(role, true);

    for (const permission of PERMISSIONS) {
      const inCode = hasPermission(resolved, permission);
      const inDoc = documented.get(permission)?.has(role) ?? false;

      expect(
        inDoc,
        `${role} / ${permission}: document says ${inDoc ? "granted" : "not granted"}, code says ${
          inCode ? "granted" : "not granted"
        }`,
      ).toBe(inCode);
    }
  });

  it("states that the platform role is granted everything", () => {
    // `resolvePermissions` is only permitted to grant the full set when the second
    // factor is present, so this also documents the rule the table depends on.
    const withAllowlist = resolvePermissions("PLATFORM_SUPER_ADMIN", true);
    const withoutAllowlist = resolvePermissions("PLATFORM_SUPER_ADMIN", false);

    for (const permission of PERMISSIONS) {
      expect(hasPermission(withAllowlist, permission)).toBe(true);
    }

    // And the floor without it is the membership baseline, never "nothing" — a
    // stray role value must not be able to reduce a member below their entitlement.
    expect([...withoutAllowlist].length).toBeGreaterThan(0);
  });
});
