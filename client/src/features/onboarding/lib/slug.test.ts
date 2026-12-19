import { describe, expect, it } from "vitest";

import {
  describeSlugProblem,
  isSlugFormatValid,
  MAX_SLUG_LENGTH,
  MIN_SLUG_LENGTH,
  SLUG_PATTERN,
  slugifyOrganizationName,
} from "./slug";

describe("slugifyOrganizationName", () => {
  it("lowercases and hyphenates the obvious case", () => {
    expect(slugifyOrganizationName("NRQ Dental Clinics")).toBe("nrq-dental-clinics");
  });

  it("collapses every run of separators into a single hyphen", () => {
    // One hyphen per run, not one per character. A naive per-character replacement
    // turns "NRQ / Dental — Clinics" into something with four hyphens in a row, which
    // the pattern then rejects outright.
    expect(slugifyOrganizationName("NRQ / Dental — Clinics")).toBe("nrq-dental-clinics");
    expect(slugifyOrganizationName("Acme    Holdings")).toBe("acme-holdings");
  });

  it("strips diacritics rather than dropping the letter", () => {
    expect(slugifyOrganizationName("Café München")).toBe("cafe-munchen");
  });

  it("removes leading and trailing separators", () => {
    expect(slugifyOrganizationName("  Acme  ")).toBe("acme");
    expect(slugifyOrganizationName("!!! Acme !!!")).toBe("acme");
    expect(slugifyOrganizationName("Acme - Clinic")).toBe("acme-clinic");
  });

  it("trims a trailing hyphen left behind by truncation", () => {
    // The regression this guards: truncating at the limit can land on the hyphen that
    // preceded a dropped word, producing "some-name-", which the pattern rejects. One
    // pass would emit an invalid slug; the second trim is what makes it valid.
    const name = `Acme ${"x".repeat(MAX_SLUG_LENGTH - 8)} Widget`;
    const slug = slugifyOrganizationName(name);

    expect(slug.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    expect(slug.endsWith("-")).toBe(false);
    expect(isSlugFormatValid(slug)).toBe(true);
  });

  it("keeps digits, which are legal in a slug", () => {
    expect(slugifyOrganizationName("Studio 54")).toBe("studio-54");
    expect(slugifyOrganizationName("24seven")).toBe("24seven");
  });

  it("returns an empty string for a name it cannot represent", () => {
    // Not an error and not a guess. The form shows an empty slug and asks the person
    // to type one, which is better than inventing a romanisation nobody chose.
    expect(slugifyOrganizationName("北京")).toBe("");
    expect(slugifyOrganizationName("")).toBe("");
    expect(slugifyOrganizationName("!!!")).toBe("");
  });

  it("always produces something the database will accept, or nothing at all", () => {
    // The property the whole module exists to guarantee. Every one of these is a real
    // shape a person might type into a name field.
    const names = [
      "NRQ Dental Clinics",
      "Café München",
      "Studio 54",
      "  Acme  ",
      "A",
      "Acme - Clinic",
      "O'Brien & Sons, Inc.",
      "Ünïcödé Ltd",
      `Acme ${"y".repeat(80)} Widget`,
    ];

    for (const name of names) {
      const slug = slugifyOrganizationName(name);
      if (slug.length === 0) continue;

      expect(slug, name).toMatch(SLUG_PATTERN);
      expect(slug.length, name).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    }
  });
});

describe("isSlugFormatValid", () => {
  it("accepts a well-formed slug", () => {
    expect(isSlugFormatValid("nrq-dental-clinics")).toBe(true);
    expect(isSlugFormatValid("a1")).toBe(true);
  });

  it("rejects the shapes the database constraint rejects", () => {
    // Each of these would fail `organizations_slug_format_check` or the length
    // check, so accepting one here would move the failure to the last step of the
    // form — after both steps, with a database error.
    for (const invalid of [
      "Acme", // uppercase
      "acme clinics", // space
      "acme_clinics", // underscore
      "-acme", // leading hyphen
      "acme-", // trailing hyphen
      "acme--clinics", // doubled hyphen
      "a", // too short
      "x".repeat(MAX_SLUG_LENGTH + 1), // too long
      "", // empty
    ]) {
      expect(isSlugFormatValid(invalid), invalid).toBe(false);
    }
  });

  it("measures length against the same bounds the constraint uses", () => {
    expect("a".repeat(MIN_SLUG_LENGTH)).toHaveLength(2);
    expect("a".repeat(MAX_SLUG_LENGTH)).toHaveLength(63);
  });
});

describe("describeSlugProblem", () => {
  it("returns null for a usable slug", () => {
    expect(describeSlugProblem("nrq-dental-clinics")).toBeNull();
  });

  it("explains each problem specifically rather than saying 'invalid'", () => {
    // A message that says only "invalid slug" makes the person guess. Each of these
    // names the actual rule.
    expect(describeSlugProblem("")).toMatch(/enter/i);
    expect(describeSlugProblem(" Acme ")).toMatch(/spaces/i);
    expect(describeSlugProblem("Acme")).toMatch(/lowercase/i);
    expect(describeSlugProblem("acme clinics")).toMatch(/hyphens/i);
    expect(describeSlugProblem("a")).toMatch(/at least/i);
    expect(describeSlugProblem("x".repeat(MAX_SLUG_LENGTH + 1))).toMatch(/fewer/i);
    expect(describeSlugProblem("acme_clinics")).toMatch(/single hyphens/i);
  });
});
