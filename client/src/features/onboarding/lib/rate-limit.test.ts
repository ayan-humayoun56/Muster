import { afterEach, describe, expect, it } from "vitest";

import {
  checkRateLimit,
  identifyRequester,
  ONBOARDING_LIMITS,
  resetRateLimits,
} from "./rate-limit";

/**
 * Every test starts from an empty counter map.
 *
 * The store is module-level, so a test that asserted on a key another test already
 * used would be reading a shared budget. `resetRateLimits` is the seam for that; it
 * is exported for this purpose and nothing else.
 */
afterEach(() => {
  resetRateLimits();
});

/**
 * Assert a verdict is an "allowed" one and return it, narrowed.
 *
 * `RateLimitVerdict` is a discriminated union, so the fields are only present on the
 * allowed branch. Reading `remaining` after an `expect(...).toBe(true)` does not
 * narrow it — the type checker has no idea an assertion ran, and a failed assertion
 * would then throw on `undefined` instead of reporting the real mismatch. This does
 * the narrowing and fails with a usable message.
 */
function allowed(verdict: ReturnType<typeof checkRateLimit>) {
  expect(verdict.allowed).toBe(true);
  if (!verdict.allowed) throw new Error("unreachable: narrowed to the allowed branch");
  return verdict;
}

/** The mirror of {@link allowed}, for the denied branch. */
function denied(verdict: ReturnType<typeof checkRateLimit>) {
  expect(verdict.allowed).toBe(false);
  if (verdict.allowed) throw new Error("unreachable: narrowed to the denied branch");
  return verdict;
}

const WINDOW = { limit: 3, windowMs: 60_000 };

describe("checkRateLimit", () => {
  it("allows requests up to the limit and refuses the one after", () => {
    const now = 1_000;

    expect(checkRateLimit("a", { ...WINDOW, now }).allowed).toBe(true);
    expect(checkRateLimit("a", { ...WINDOW, now }).allowed).toBe(true);

    expect(allowed(checkRateLimit("a", { ...WINDOW, now })).remaining).toBe(0);

    // The fourth is over. This is the whole point of the module.
    expect(checkRateLimit("a", { ...WINDOW, now }).allowed).toBe(false);
  });

  it("counts the first request against the budget", () => {
    // A limiter that reported `limit` remaining on the *first* request would let a
    // caller through `limit + 1` requests before noticing.
    expect(allowed(checkRateLimit("a", { ...WINDOW, now: 0 })).remaining).toBe(WINDOW.limit - 1);
  });

  it("counts down `remaining` so a caller can show it", () => {
    const remaining: number[] = [];
    for (const now of [0, 0, 0]) {
      remaining.push(allowed(checkRateLimit("a", { ...WINDOW, now })).remaining);
    }
    expect(remaining).toEqual([2, 1, 0]);
  });

  it("does not let a refused request extend the window", () => {
    // A denied call must be free. If it pushed `resetsAt` out, a caller could stay
    // blocked indefinitely by continuing to retry — self-defeating for them, but it
    // also means the limit never behaves the way the retry hint claims.
    const first = allowed(checkRateLimit("x", { limit: 1, windowMs: 1_000, now: 0 }));

    checkRateLimit("x", { limit: 1, windowMs: 1_000, now: 100 });
    denied(checkRateLimit("x", { limit: 1, windowMs: 1_000, now: 200 }));

    // The window end is unchanged by the denials, so the caller is told the truth
    // about how long to wait rather than being pushed further out by its own retries.
    const fresh = allowed(checkRateLimit("y", { limit: 1, windowMs: 1_000, now: 0 }));
    expect(Math.ceil((first.resetsAt - 100) / 1000)).toBe(1);
    expect(fresh.resetsAt).toBe(1_000);
  });

  it("starts a new window once the previous one has elapsed", () => {
    expect(checkRateLimit("a", { ...WINDOW, now: 0 }).allowed).toBe(true);
    expect(checkRateLimit("a", { ...WINDOW, now: 0 }).allowed).toBe(true);
    expect(checkRateLimit("a", { ...WINDOW, now: 0 }).allowed).toBe(true);
    expect(checkRateLimit("a", { ...WINDOW, now: 0 }).allowed).toBe(false);

    // One millisecond past the window end: allowed again.
    expect(allowed(checkRateLimit("a", { ...WINDOW, now: 60_000 })).remaining).toBe(
      WINDOW.limit - 1,
    );
  });

  it("treats the exact window boundary as the new window", () => {
    // `>=` rather than `>` at the boundary. A request arriving at exactly `resetsAt`
    // belongs to the new window; counting it against the old one would make the
    // effective limit depend on millisecond arithmetic at the exact instant a caller
    // is retrying.
    allowed(checkRateLimit("a", { limit: 1, windowMs: 1_000, now: 0 }));

    denied(checkRateLimit("a", { limit: 1, windowMs: 1_000, now: 999 }));
    expect(checkRateLimit("a", { limit: 1, windowMs: 1_000, now: 1_000 }).allowed).toBe(true);
  });

  it("reports a retry hint in seconds, never less than one", () => {
    checkRateLimit("a", { limit: 1, windowMs: 60_000, now: 0 });

    // 100ms left would round down to 0, which would tell a caller to retry
    // immediately and collect another refusal.
    expect(denied(checkRateLimit("a", { limit: 1, windowMs: 60_000, now: 59_900 })).retryAfterSeconds).toBe(1);
    expect(denied(checkRateLimit("a", { limit: 1, windowMs: 60_000, now: 30_000 })).retryAfterSeconds).toBe(30);
  });

  it("keeps separate budgets per key", () => {
    for (const now of [0, 0, 0]) {
      expect(checkRateLimit("a", { ...WINDOW, now }).allowed).toBe(true);
    }
    expect(checkRateLimit("a", { ...WINDOW, now: 0 }).allowed).toBe(false);

    // A second caller is unaffected by the first exhausting theirs. This is the
    // property that makes the limit per-caller rather than global.
    expect(checkRateLimit("b", { ...WINDOW, now: 0 }).allowed).toBe(true);
  });
});

describe("identifyRequester", () => {
  const withHeaders = (entries: Record<string, string>) => new Headers(entries);

  it("uses the leftmost x-forwarded-for entry", () => {
    // The leftmost is the original client. A later entry is this application's own
    // infrastructure, so keying on it would make the limit global instead of
    // per-caller — every request through the proxy would share one budget.
    expect(identifyRequester(withHeaders({ "x-forwarded-for": "203.0.113.7" }))).toBe(
      "203.0.113.7",
    );
    expect(
      identifyRequester(withHeaders({ "x-forwarded-for": "203.0.113.7, 10.0.0.1, 10.0.0.2" })),
    ).toBe("203.0.113.7");
  });

  it("trims whitespace around a chain entry", () => {
    expect(identifyRequester(withHeaders({ "x-forwarded-for": "  203.0.113.7 , 10.0.0.1" }))).toBe(
      "203.0.113.7",
    );
  });

  it("falls back to x-real-ip", () => {
    expect(identifyRequester(withHeaders({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
  });

  it("prefers x-forwarded-for over x-real-ip when both are present", () => {
    expect(
      identifyRequester(
        withHeaders({ "x-forwarded-for": "203.0.113.7", "x-real-ip": "10.0.0.1" }),
      ),
    ).toBe("203.0.113.7");
  });

  it("collides callers into one bucket when no header is present", () => {
    // "unidentified" is a deliberate collision, not a missing value. A deployment
    // that strips the header still gets a limit — a coarse one — instead of no limit,
    // which is the safe direction for this to fail in.
    const none = identifyRequester(withHeaders({}));
    expect(none).toBe("unidentified");
    expect(identifyRequester(withHeaders({}))).toBe(none);
  });

  it("handles an empty or whitespace-only header without returning an empty key", () => {
    // An empty key would make every headerless caller share the `""` budget while
    // looking distinct in a log. Both are the same problem, so both return the same
    // stable sentinel.
    expect(identifyRequester(withHeaders({ "x-forwarded-for": "" }))).toBe("unidentified");
    expect(identifyRequester(withHeaders({ "x-forwarded-for": "   " }))).toBe("unidentified");
    expect(identifyRequester(withHeaders({ "x-forwarded-for": ", 10.0.0.1" }))).toBe(
      "unidentified",
    );
    expect(identifyRequester(withHeaders({ "x-real-ip": "  " }))).toBe("unidentified");
  });
});

describe("ONBOARDING_LIMITS", () => {
  it("allows enough attempts to survive a real mistake, and not enough to walk a list", () => {
    // Documenting the ratio rather than the number: five per hour tolerates a person
    // behind an office NAT who fat-fingers the form a few times, and stops a script
    // that walks a list of company names.
    expect(ONBOARDING_LIMITS.createOrganization).toEqual({ limit: 5, windowMs: 3_600_000 });
  });

  it("is stricter about resend, which sends mail", () => {
    expect(ONBOARDING_LIMITS.resendVerification.limit).toBeLessThan(
      ONBOARDING_LIMITS.createOrganization.limit,
    );
  });
});
