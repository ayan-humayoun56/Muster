import { describe, expect, it } from "vitest";

import {
  FALLBACK_TIMEZONES,
  supportedTimezones,
} from "@/app/(onboarding)/organization/create/page";
import { organizationStepSchema } from "./schemas";

/**
 * Every offered timezone must be a value the form can actually accept.
 *
 * The select is built from one list and validated by another, and nothing in the type
 * system connects them: `timezones` is `readonly string[]` and the field is a string.
 * A zone can therefore be rendered as an `<option>` and be rejected on submit, which
 * is the worst shape a select can have — the person picks the one value that looks
 * right and is told it is invalid, with a rule they have no way to see.
 *
 * This asserts the two lists agree. It caught a bare `UTC` in the static fallback
 * list, which the pattern requires a region segment for and which therefore could
 * never be selected.
 */
describe("supportedTimezones", () => {
  it("offers only zones the schema accepts", () => {
    for (const zone of supportedTimezones()) {
      const result = organizationStepSchema.safeParse({
        organizationName: "Acme",
        organizationSlug: "acme",
        timezone: zone,
      });

      expect(result.success, `${zone} is offered but rejected by the form`).toBe(true);
    }
  });

  // The runtime list and the fallback are asserted separately, because they are only
  // ever both reachable in a test. On any current runtime `supportedTimezones()`
  // returns the 418 real zones and the fallback is dead code that no end-to-end path
  // touches — so asserting the fallback through the function would prove nothing.
  it("offers only zones the schema accepts, in the fallback list too", () => {
    for (const zone of FALLBACK_TIMEZONES) {
      const result = organizationStepSchema.safeParse({
        organizationName: "Acme",
        organizationSlug: "acme",
        timezone: zone,
      });

      expect(result.success, `${zone} is in the fallback but rejected by the form`).toBe(
        true,
      );
    }
  });

  it("does not offer a bare UTC, which the pattern cannot accept", () => {
    // `UTC` is the value people look for and the one that cannot be used: the
    // accepted pattern requires a region segment. Offering it as an option produces a
    // choice that always fails validation.
    expect(FALLBACK_TIMEZONES).not.toContain("UTC");
    expect(FALLBACK_TIMEZONES).toContain("Etc/UTC");
  });

  it("is not empty, so the select is never a dead control", () => {
    expect(supportedTimezones().length).toBeGreaterThan(0);
  });

  it("offers no duplicates", () => {
    const zones = supportedTimezones();
    expect(new Set(zones).size).toBe(zones.length);
  });

  it("names the regions people actually live in", () => {
    // Not exhaustive and not meant to be: a couple of well-known zones, so that a
    // truncated or emptied list fails here rather than passing on a single entry.
    const zones = supportedTimezones();
    for (const expected of ["Europe/London", "America/New_York", "Asia/Karachi"]) {
      expect(zones, `expected ${expected} to be offered`).toContain(expected);
    }
  });
});
