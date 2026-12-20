import { describe, expect, it } from "vitest";

import { parseActivationLink } from "./activation";

/**
 * The activation link is a credential in a URL, so every value in it is
 * attacker-controlled and nothing is trusted before the auth server has seen it.
 * These tests pin the two decisions that are made in the browser's absence — what
 * gets forwarded, and what gets rejected before forwarding.
 */

describe("parseActivationLink", () => {
  it("accepts an invitation link", () => {
    // The shape the email template produces: `{{ .TokenHash }}` and `{{ .Type }}`
    // in the query string, so the exchange can happen server-side.
    const link = parseActivationLink({ token_hash: "abc123XYZ_-", type: "invite" });

    expect(link).toEqual({ ok: true, tokenHash: "abc123XYZ_-", type: "invite" });
  });

  it("accepts a recovery link, which reaches the same screen", () => {
    // An administrator who resends, or a provisioned user asked to set a password,
    // arrives here legitimately. It is the same screen with the same one-time
    // credential, so it is the same code path.
    const link = parseActivationLink({ token_hash: "tok", type: "recovery" });

    expect(link).toEqual({ ok: true, tokenHash: "tok", type: "recovery" });
  });

  it("reports a bare URL as missing rather than invalid", () => {
    // Somebody typed the address, or followed an old bookmark. Nothing has gone
    // wrong, so the page explains what the screen is for instead of telling them
    // to ask for a new link they never had.
    expect(parseActivationLink({})).toEqual({ ok: false, reason: "missing" });
  });

  it("reports a broken token as invalid", () => {
    // A link that has been tampered with, or one the auth server no longer honours.
    // The message has to ask for a new link, which a "missing" message would not.
    for (const params of [
      { token_hash: "abc", type: "nonsense" },
      { token_hash: "", type: "invite" },
      { token_hash: "has spaces", type: "invite" },
      { token_hash: "abc", type: undefined },
      { token_hash: undefined, type: "invite" },
    ]) {
      expect(parseActivationLink(params)).toEqual({ ok: false, reason: "invalid" });
    }
  });

  it("rejects a token type outside the allow-list, before it can be forwarded", () => {
    // `verifyOtp` dispatches on this string, so an unvalidated value would let a
    // caller choose which token class is presented. Each class carries different
    // assumptions about whose identity the resulting session belongs to. The
    // rejection happens here so the value never reaches the auth server at all.
    const accepted: string[] = [];
    const rejected: string[] = [];

    for (const type of [
      "invite",
      "recovery",
      "magiclink",
      "email_change",
      "signup",
      "phone",
      "Invite",
      "",
    ]) {
      const link = parseActivationLink({ token_hash: "abc", type });

      if (link.ok) accepted.push(type);
      else rejected.push(type);
    }

    expect(accepted).toEqual(["invite", "recovery"]);
    expect(rejected).toHaveLength(6);
  });

  it("does not accept a signup or email-change token, because the product has neither flow", () => {
    // Self-service signup is off everywhere in the product, and a change of email is
    // an account-security action with its own confirmation. Accepting either here
    // would give this screen a way to authenticate a class of user the
    // organization never provisioned.
    expect(parseActivationLink({ token_hash: "abc", type: "signup" }).ok).toBe(false);
    expect(parseActivationLink({ token_hash: "abc", type: "email_change" }).ok).toBe(
      false,
    );
  });

  it("takes the first value of a repeated parameter rather than joining it", () => {
    // Joining would produce a string that satisfies the pattern while addressing no
    // real token — a value that looks valid and is not. Taking the first keeps the
    // failure where it belongs, at the auth server, which rejects it.
    const link = parseActivationLink({
      token_hash: ["first", "second"],
      type: ["invite", "invite"],
    });

    expect(link).toEqual({ ok: true, tokenHash: "first", type: "invite" });
  });

  it("bounds the token length so a long URL is not forwarded verbatim", () => {
    // Without a ceiling, a bookmarked or crafted URL of several kilobytes is sent to
    // the auth server on every visit. The real token is a base64url-encoded 32-byte
    // digest, so 255 is comfortably above it and well below anything useful.
    const link = parseActivationLink({
      token_hash: "a".repeat(256),
      type: "invite",
    });

    expect(link).toEqual({ ok: false, reason: "invalid" });
    expect(parseActivationLink({ token_hash: "a".repeat(255), type: "invite" }).ok).toBe(
      true,
    );
  });
});
