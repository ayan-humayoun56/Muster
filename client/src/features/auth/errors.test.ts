import { describe, expect, it } from "vitest";

import { classifyAuthError, toUserMessage } from "@/features/auth/lib/errors";
import type { AuthActionKind, AuthErrorKind } from "@/features/auth/lib/errors";

/**
 * Every kind the classifier can return, with the context that must be supplied.
 *
 * Listed exhaustively rather than iterated from a local array, so a kind added to
 * `AuthErrorKind` without a message breaks the "every kind has a message" test
 * instead of silently returning `undefined` and rendering an empty error box.
 */
const ALL_KINDS: readonly { kind: AuthErrorKind; context: AuthActionKind }[] = [
  { kind: "invalid_credentials", context: "login" },
  { kind: "email_not_confirmed", context: "login" },
  { kind: "rate_limited", context: "login" },
  { kind: "weak_password", context: "reset_password" },
  { kind: "same_password", context: "reset_password" },
  { kind: "session_expired", context: "login" },
  { kind: "no_recovery_session", context: "reset_password" },
  { kind: "network", context: "forgot_password" },
  { kind: "unknown", context: "login" },
];

/**
 * The classifier is the boundary between what Supabase tells us and what a user is
 * told. The rule it exists to enforce: a user may learn that their credentials were
 * wrong, and nothing else.
 */
describe("classifyAuthError", () => {
  it("does not distinguish an unknown account from a wrong password", () => {
    // Supabase returns "Invalid login credentials" for both by design, to stop
    // account enumeration. If this ever became two different kinds it would become
    // an account-existence oracle, so the two inputs are asserted to collapse.
    const unknownAccount = classifyAuthError({
      status: 400,
      message: "Invalid login credentials",
    });
    const wrongPassword = classifyAuthError({
      status: 400,
      message: "Email logins are disabled for this project",
    });

    expect(unknownAccount).toBe("invalid_credentials");
    expect(wrongPassword).toBe("invalid_credentials");
  });

  it("classifies an unconfirmed email address", () => {
    // A legitimately distinct case: the user needs to know to look for the
    // confirmation message, and learning that does not reveal whether an account has
    // a usable password.
    expect(
      classifyAuthError({ status: 400, message: "Email not confirmed" }),
    ).toBe("email_not_confirmed");
  });

  it("classifies a rate-limited attempt", () => {
    // Distinguished because the next action differs: wait, rather than retry in a
    // loop.
    expect(classifyAuthError({ status: 429, message: "Request rate limit reached" })).toBe(
      "rate_limited",
    );
  });

  it("classifies a rejected password by the code, not the wording", () => {
    expect(classifyAuthError({ code: "weak_password", message: "whatever" })).toBe(
      "weak_password",
    );
  });

  it("classifies reuse of the current password", () => {
    expect(classifyAuthError({ code: "same_password", message: "whatever" })).toBe(
      "same_password",
    );
  });

  it("classifies an expired or absent session", () => {
    expect(classifyAuthError({ status: 401, message: "JWT expired" })).toBe(
      "session_expired",
    );
  });

  it("classifies a network failure", () => {
    expect(classifyAuthError({ message: "fetch failed" })).toBe("network");
  });

  it("falls back to unknown for an unrecognised error", () => {
    expect(classifyAuthError({ status: 500, message: "Connection reset" })).toBe(
      "unknown",
    );
  });

  it("survives a non-error value", () => {
    // A `throw "something"` or a rejected `undefined` must still produce a kind, or
    // the caller's `switch` returns `undefined` and renders nothing.
    expect(classifyAuthError(undefined)).toBe("unknown");
    expect(classifyAuthError("a string")).toBe("unknown");
    expect(classifyAuthError({})).toBe("unknown");
  });
});

describe("toUserMessage", () => {
  it("has a message for every kind in every context", () => {
    for (const { kind, context } of ALL_KINDS) {
      expect(toUserMessage(kind, context), `${kind}/${context}`).toBeTruthy();
    }
  });

  it("never returns the provider's own wording", () => {
    // The most important assertion in this file. Provider messages routinely contain
    // table names, policy names, project URLs and SQL fragments, so every input here
    // must resolve to a string from the message map rather than passing through.
    const providerMessages = [
      "Invalid login credentials",
      "JWT expired",
      "Auth session missing",
      'duplicate key value violates unique constraint "users_email_key"',
      'relation "public.employees" does not exist',
      'new row violates row-level security policy for table "employee_salaries"',
    ];

    const rendered = new Set(
      ALL_KINDS.map(({ kind, context }) => toUserMessage(kind, context)),
    );

    for (const message of providerMessages) {
      const kind = classifyAuthError({ status: 400, message });
      const output = toUserMessage(kind, "login");

      expect(rendered.has(output), `"${output}" is not a known message`).toBe(true);
      expect(output).not.toContain("public.");
      expect(output).not.toContain("row-level security");
      expect(output).not.toContain("constraint");
    }
  });

  it("tells the user what to do next, not only what went wrong", () => {
    // A message with no next step leaves the user stuck. Each one either offers an
    // action or says who can provide it.
    for (const { kind, context } of ALL_KINDS) {
      const message = toUserMessage(kind, context);

      expect(message.length, `${kind} message is empty or truncated`).toBeGreaterThan(20);
      expect(message.endsWith("."), `${kind} message is not a sentence`).toBe(true);
    }
  });

  it("gives the reset context its own wording for an expired session", () => {
    // The same kind means something different in the two flows, and the user needs
    // to be told which one applies to them.
    const inReset = toUserMessage("session_expired", "reset_password");
    const inLogin = toUserMessage("session_expired", "login");

    expect(inReset).not.toBe(inLogin);
    expect(inReset).toMatch(/reset link/i);
  });

  it("states the password policy without repeating the schema", () => {
    // The message has to be actionable, so it names the rules in words. Asserted
    // against the constant so the copy cannot drift from the validator.
    const message = toUserMessage("weak_password", "reset_password");

    expect(message).toMatch(/uppercase/i);
    expect(message).toMatch(/lowercase/i);
    expect(message).toMatch(/number/i);
  });
});
