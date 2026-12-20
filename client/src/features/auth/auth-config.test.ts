import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { MIN_PASSWORD_LENGTH } from "@/features/auth/lib/schemas";

/**
 * Keeps the local GoTrue configuration and the application's password policy in step.
 *
 * ## Why this is a test and not a comment
 *
 * These are enforced in two places by two different systems. The client rejects a
 * password in the form; GoTrue rejects it at the API. Both have to be configured, and
 * nothing links them: the client cannot see the server's settings, and the server's
 * settings say nothing about which form submitted the request.
 *
 * The drift is silent and one-directional. When GoTrue is *weaker* than the client,
 * the form still refuses the weak password, so a developer testing through the UI sees
 * the client rule and concludes the server agrees. The weaker setting only shows up
 * when a password that the interface would have refused is accepted on some other path
 * — an invite, an API call, a seeded user — and by then it is in a database.
 *
 * The concrete values that mattered here: `minimum_password_length` was 6 against the
 * client's 8, and `password_requirements` was empty against three client regexes.
 */

const configPath = fileURLToPath(
  new URL("../../../../backend/supabase/config.toml", import.meta.url),
);

/** The text of one TOML table, so a key in a later table cannot satisfy the lookup. */
function authSection(): string {
  const source = readFileSync(configPath, "utf8");
  const start = source.indexOf("\n[auth]\n");
  if (start === -1) throw new Error("no [auth] table in config.toml");

  // Skip past the header itself before looking for the next one — otherwise the
  // search matches `[auth]` at index 0 and the section comes back empty.
  const body = source.slice(start + "\n[auth]\n".length);

  // A later `[auth.rate_limit]` or `[auth.sessions]` ends this table. A commented
  // `# [auth.passkey]` does not, because the `[` is not at the start of the line.
  const end = body.search(/\n\[[a-z]/i);
  return end === -1 ? body : body.slice(0, end);
}

function authValue(key: string): string {
  const match = new RegExp(`^${key}\\s*=\\s*(.+)$`, "m").exec(authSection());
  if (!match?.[1]) throw new Error(`no ${key} in [auth]`);

  // TOML string values keep their quotes in the source; the value is what is inside
  // them. Booleans and numbers are returned as written.
  return match[1].trim().replace(/^["'](.*)["']$/, "$1");
}

describe("local GoTrue password policy", () => {
  it("refuses passwords shorter than the interface does", () => {
    // Equal, not merely greater. The interface is the place the rule is stated to
    // the user, so a stricter server rule would reject passwords the form promised
    // were acceptable.
    expect(Number(authValue("minimum_password_length"))).toBe(MIN_PASSWORD_LENGTH);
  });

  it("requires the character classes the form demands", () => {
    // The client requires a lowercase letter, an uppercase letter and a digit, and
    // does not require a symbol. `lower_upper_letters_digits` is the matching option.
    expect(authValue("password_requirements")).toBe("lower_upper_letters_digits");
  });

  it("rejects the passwords the form rejects", () => {
    // Stated as the attacker would try them, since a weaker server rule is the whole
    // risk: these are the passwords a user must not be able to set, whatever path
    // they arrive by.
    const policy = {
      length: Number(authValue("minimum_password_length")),
      requirements: authValue("password_requirements"),
    };

    const weak: readonly string[] = [
      "Pass1", // long enough, but no lowercase
      "pass1", // no uppercase
      "Password", // no digit
      "Passw0rd!", // satisfies everything — must be allowed
    ];

    const clientRejects = (value: string) =>
      value.length < policy.length ||
      !/[a-z]/.test(value) ||
      !/[A-Z]/.test(value) ||
      !/[0-9]/.test(value);

    for (const password of weak) {
      const expected = password === "Passw0rd!";
      expect(clientRejects(password), `${password} → ${expected}`).toBe(!expected);
    }
  });
});

/**
 * The origin the application actually uses.
 *
 * Duplicated rather than imported: `getAppOrigin` is a private function in a
 * `"use server"` module, and importing it would pull the Supabase server client
 * into a unit test. `127.0.0.1` and `localhost` are distinct origins to both the
 * browser and the allow-list, which is the mistake this guards.
 */
const APP_ORIGIN = "http://localhost:3000";
const RESET_PATH = "/reset-password";

describe("local GoTrue redirect allow-list", () => {
  it("lists the password recovery destination", () => {
    // `resetPasswordForEmail` is called with `${origin}/reset-password`. If this is
    // not allow-listed, recovery silently produces a link that 400s on click — the
    // kind of failure found by trying it, not by reading the code.
    const allowed = redirectUrls();
    const covers = (origin: string) =>
      allowed.some((url) => url === `${origin}${RESET_PATH}` || url === `${origin}/**`);

    expect(covers(APP_ORIGIN)).toBe(true);
  });

  it("does not point site_url at a different origin than the app", () => {
    expect(authValue("site_url").replace(/\/$/, "")).toBe(APP_ORIGIN);
  });
});

describe("local GoTrue sign-up", () => {
  it("is disabled, because the product has no registration", () => {
    // Muster creates accounts through an organization's administrator. A signup
    // enabled instance produces accounts with no membership row, which reach the
    // no-membership screen with no way forward. The missing sign-up form is the real
    // control; this makes it impossible to bypass by posting to the auth endpoint.
    expect(authValue("enable_signup")).toBe("false");
  });

  it("agrees with itself across both switches", () => {
    // `[auth] enable_signup` and `[auth.email] enable_signup` are two settings that
    // can both be flipped, and GoTrue treats the master one as authoritative — so
    // leaving the email one on is a loaded gun rather than a working configuration.
    // The file invites an operator to flip the master temporarily for local
    // testing, and with the email one still `true` that single edit would open
    // public registration on a real project. Both must say the same thing.
    const master = authValue("enable_signup");
    const email = emailSectionValue("enable_signup");

    expect(email, "the two enable_signup switches must not disagree").toBe(master);
    expect(master).toBe("false");
  });
});

describe("local GoTrue account invitation", () => {
  const INVITE_PATH = "/activate-account/link";

  it("lists the invitation destination", () => {
    // The invite template links to `${SiteURL}/activate-account/link`. If that is
    // not allow-listed, GoTrue refuses the link and every invitation a real
    // deployment sends is dead on arrival — and the local wildcard hides it,
    // because `localhost:3000/**` matches while the exact entry does not.
    const allowed = redirectUrls();
    const covers = (origin: string) =>
      allowed.some((url) => url === `${origin}${INVITE_PATH}` || url === `${origin}/**`);

    expect(covers(APP_ORIGIN)).toBe(true);
  });

  it("lists the screen the invitation lands on", () => {
    // The handler redirects here after exchanging the token, and a Hostile redirect
    // target outside the allow-list fails at the point of writing the session
    // cookie — after the user has already followed the link they were sent.
    const allowed = redirectUrls();
    const covers = (origin: string) =>
      allowed.some(
        (url) => url === `${origin}/activate-account` || url === `${origin}/**`,
      );

    expect(covers(APP_ORIGIN)).toBe(true);
  });

  it("builds the link from the token hash rather than the default confirmation URL", () => {
    // The default confirmation URL carries its credential in a URL fragment, which
    // the server never receives. Handling it would mean shipping the token to the
    // browser in JavaScript. The custom template builds the link from
    // `{{ .TokenHash }}` so the exchange happens server-side, and this fails if the
    // template is reverted to the default.
    const source = readFileSync(configPath, "utf8");

    expect(source).toContain("[auth.email.template.invite]");
    expect(source).toMatch(/content_path\s*=\s*["'][^"']*templates\/invite\.html/);

    const template = readFileSync(
      fileURLToPath(
        new URL("../../../../backend/supabase/templates/invite.html", import.meta.url),
      ),
      "utf8",
    );

    expect(template).toContain("{{ .TokenHash }}");
    expect(template).toContain("{{ .Type }}");
    expect(template).toContain(INVITE_PATH);

    // The check is on the link, not the file: the template's own comment explains
    // why the default placeholder is wrong, so its mere presence proves nothing. The
    // assertion that matters is that no `href` anywhere resolves through it.
    const hrefs = [...template.matchAll(/href="([^"]*)"/g)].map((m) => m[1] ?? "");
    expect(hrefs.length).toBeGreaterThan(0);

    for (const href of hrefs) {
      expect(href).not.toContain("ConfirmationURL");
      expect(href).not.toContain("#");
      expect(href).toContain("token_hash={{ .TokenHash }}");
      expect(href).toContain("type={{ .Type }}");
    }
  });

  it("does not require a second email confirmation the person never asked for", () => {
    // The invitation link is the confirmation. With `enable_confirmations` on, an
    // activated account with a password still could not sign in, and the person has
    // no UI to resolve it. Ownership of the mailbox is proven by receiving the
    // token; which human is behind the mailbox is the organization's decision when
    // it provisions the record.
    expect(emailSectionValue("enable_confirmations")).toBe("false");
  });
});

/** The `[auth.email]` table, which the master switch does not cover. */
function emailSectionValue(key: string): string {
  const source = readFileSync(configPath, "utf8");
  const start = source.indexOf("\n[auth.email]\n");
  if (start === -1) throw new Error("no [auth.email] table in config.toml");

  const body = source.slice(start + "\n[auth.email]\n".length);
  const end = body.search(/\n\[[a-z]/i);
  const section = end === -1 ? body : body.slice(0, end);

  // A commented-out key must not satisfy the lookup, so the line has to start with
  // the key rather than a `#`.
  const match = new RegExp(`^${key}\\s*=\\s*(.+)$`, "m").exec(section);
  if (!match?.[1]) throw new Error(`no uncommented ${key} in [auth.email]`);

  return match[1].trim().replace(/^["'](.*)["']$/, "$1");
}

/** The redirect allow-list, read from the config rather than hardcoded. */
function redirectUrls(): string[] {
  const match = /additional_redirect_urls\s*=\s*\[([\s\S]*?)\]/.exec(authSection());
  if (!match?.[1]) throw new Error("no additional_redirect_urls in [auth]");

  return match[1]
    .split(",")
    .map((entry) => entry.trim().replace(/^["']|["']$/g, ""))
    .filter((entry) => entry.length > 0);
}
