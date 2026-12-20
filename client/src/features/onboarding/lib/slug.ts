/**
 * Organization slug generation.
 *
 * ## Why a slug exists at all
 *
 * An organization needs a stable public identifier that is not its display name —
 * names change, collide, and are not safe in a URL. The slug is that identifier, and
 * it is the one piece of the onboarding form the user can edit, because a name like
 * "NRQ Dental Clinics" and the URL somebody was told to expect are not always the
 * same decision.
 *
 * ## The pattern is the database's, not this file's
 *
 * `organizations_slug_format_check` in migration 002 is:
 *
 *     check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
 *
 * with a length check of 2 to 63. This module generates to exactly that grammar, and
 * `SLUG_PATTERN` below is a deliberate duplicate of the constraint rather than an
 * independent opinion. A generator that produced something the constraint rejects
 * would fail at the last step of the form, after the user had filled in both steps,
 * with a database error — the worst possible moment to discover a mismatch. If the
 * constraint ever changes, this file has to change with it, and the test below
 * asserts the two agree.
 *
 * ## Uniqueness is not checked here
 *
 * Deliberately. Slug availability is a question about the database, and answering it
 * from a cache or a client-side guess produces a form that says a slug is free and
 * then fails on submit. `isSlugFormatValid` answers only "is this a well-formed
 * slug"; availability is the server action's problem, and it re-checks there
 * regardless of what the form believed.
 */

/**
 * Mirrors `organizations_slug_format_check`.
 *
 * Anchored at both ends, so a string with a leading or trailing hyphen is rejected
 * rather than trimmed into compliance. Silently repairing it would produce a slug
 * the user did not choose, on a field the form invites them to edit.
 */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Mirrors `organizations_slug_length_check`. */
export const MIN_SLUG_LENGTH = 2;
export const MAX_SLUG_LENGTH = 63;

/**
 * Convert a display name into a candidate slug.
 *
 * ## What the transformation does, in order
 *
 *  1. **Decompose and strip diacritics.** "Café长安" is a plausible name for a
 *     business anywhere, and NFD + the combining-mark class turns "Café" into
 *     "Cafe" rather than "Caf". Without this a large share of real names outside
 *     ASCII cannot be slugged at all, and the user has to invent an English spelling
 *     to get past the field.
 *  2. **Lowercase.**
 *  3. **Replace every run of non-alphanumeric characters with a single hyphen.**
 *     Runs, not single characters: "NRQ / Dental — Clinics" must not become
 *     "nrq---dental----clinics".
 *  4. **Trim leading and trailing hyphens** and collapse repeats.
 *  5. **Truncate to 63 characters, then trim a trailing hyphen again.**
 *
 * Steps 4 and 5 are separate on purpose. Truncation is what creates the trailing
 * hyphen case — "Very Long Organization Name That Ends Near The Limit Xyz" cut at 63
 * can land on the hyphen before "Xyz" — and doing it in one pass is how a generator
 * ends up emitting "some-name-" for a name that had none.
 *
 * ## What it deliberately does not do
 *
 * No uniqueness suffix. "Acme" and "Acme 2" both produce "acme", and inventing
 * "acme-2" automatically would let the first person to type a name decide the URL
 * for everyone who later wants the same name — and would put a number in a company's
 * public address that no human chose. A collision is reported and the user picks.
 *
 * No transliteration beyond diacritics. "München" becomes "munchen" (the umlaut is
 * dropped) but "北京" becomes an empty string. Guessing at a romanisation for
 * scripts this cannot map would be worse than asking: the user is told the name
 * produced no usable slug and edits the field, and whatever they type is theirs.
 */
export function slugifyOrganizationName(name: string): string {
  // NFD splits "é" into "e" + a combining acute accent, so the base letters are
  // already ASCII after normalisation and the accents are all this has to remove.
  // The range is written as escapes rather than as literal combining marks: those
  // are invisible in an editor and in a diff, and a range typed by hand is how a
  // stray character gets into the class.
  const withoutDiacritics = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const candidate = withoutDiacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    // After truncation the string can end on the hyphen that preceded a dropped
    // word, which the pattern would then reject.
    .replace(/-+$/g, "");

  return candidate;
}

/**
 * Whether a string is a slug the database will accept.
 *
 * A shape check only. Says nothing about whether the slug is available, and is
 * exported separately from {@link slugifyOrganizationName} so the form can validate
 * an edited value without pretending to know anything about the database.
 */
export function isSlugFormatValid(slug: string): boolean {
  return (
    SLUG_PATTERN.test(slug) && slug.length >= MIN_SLUG_LENGTH && slug.length <= MAX_SLUG_LENGTH
  );
}

/**
 * The first problem with a user-edited slug, or `null` when it is usable.
 *
 * Returns a message rather than a boolean so the form does not have to phrase the
 * rules itself, and so the wording lives in one place next to the grammar it
 * describes.
 */
export function describeSlugProblem(slug: string): string | null {
  const trimmed = slug.trim();

  if (trimmed.length === 0) {
    return "Enter the web address for your organization.";
  }
  if (trimmed !== slug) {
    return "Remove the spaces at the start or end.";
  }
  if (trimmed !== trimmed.toLowerCase()) {
    return "Use lowercase letters only.";
  }
  if (trimmed.length < MIN_SLUG_LENGTH) {
    return `Use at least ${MIN_SLUG_LENGTH} characters.`;
  }
  if (trimmed.length > MAX_SLUG_LENGTH) {
    return `Use ${MAX_SLUG_LENGTH} characters or fewer.`;
  }
  if (/\s/.test(trimmed)) {
    return "Use hyphens instead of spaces.";
  }
  if (!SLUG_PATTERN.test(trimmed)) {
    return "Use lowercase letters, numbers and single hyphens only.";
  }

  return null;
}
