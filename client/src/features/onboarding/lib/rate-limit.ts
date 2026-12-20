/**
 * Abuse protection for the public onboarding endpoint.
 *
 * ## Why this is in-process, and what that costs
 *
 * `AGENTS.md` forbids introducing infrastructure the product does not need, and
 * forbids third-party services "merely for basic MVP protection". A hosted Supabase
 * project has no Redis, and adding one for a signup endpoint would be exactly the
 * over-building the rule is written against. So this is a process-local counter.
 *
 * That choice has consequences, stated plainly rather than discovered in production:
 *
 *  - **It is per instance.** A deployment running three instances allows roughly
 *    three times the configured rate, because each counts independently.
 *  - **It resets on deploy and on scale-to-zero.** A determined attacker can wait
 *    out a cold start.
 *  - **It is lost on restart**, so a burst spanning a deploy is not counted.
 *
 * For an MVP with modest sign-up volume that is a reasonable trade, and it is
 * strictly better than no limit at all. It is *not* sufficient protection for a
 * public endpoint facing a motivated attacker. The real limit for that case is
 * upstream: Supabase Auth rate-limits the confirmation emails this flow sends, which
 * is the abuse that actually costs money and reputation, and it holds regardless of
 * how many application instances exist. This module is a cheap first layer in front
 * of it, and `docs/auth.md` §2b records the condition under which it should be
 * replaced with a shared store.
 *
 * ## The identifier is attacker-controlled, deliberately
 *
 * `identifyRequester` reads `x-forwarded-for`, which anybody can set. It could not
 * be otherwise: the request carries no authenticated identity yet — that is the whole
 * premise of this flow — so there is nothing but the network address to distinguish
 * one caller from another.
 *
 * A forged header therefore means a caller can get a fresh budget by changing it,
 * and pretending otherwise would be the more dangerous failure. What the header does
 * still buy is a ceiling on a *single* caller who is not forging it, which is the
 * accidental double-click, the stuck retry loop and the naive script — the cases
 * worth stopping. Behind a proxy that overwrites the header, as Supabase's and most
 * hosts' do, the value is the real client address and the limit binds properly.
 *
 * Identity is also keyed alongside the address for the email-sending paths, so a
 * single caller cannot use one endpoint to spray confirmation mail at a list of
 * addresses.
 *
 * ## Why time is a parameter
 *
 * `now` defaults to `Date.now()` and is otherwise injected, so the tests exercise
 * window expiry and refill by passing timestamps rather than by waiting. A rate
 * limiter whose behaviour can only be tested by sleeping is a rate limiter whose
 * boundary conditions go untested, and the boundary is the part that matters.
 */

/** A window of requests, and when it stops counting. */
type Window = {
  count: number;
  /** Epoch milliseconds at which this window ends and the count resets. */
  resetsAt: number;
};

export type RateLimitOptions = {
  /** Requests permitted per window. */
  limit: number;
  windowMs: number;
  /** Injectable clock, for tests. */
  now?: number;
};

export type RateLimitVerdict =
  | { allowed: true; remaining: number; resetsAt: number }
  | { allowed: false; retryAfterSeconds: number };

/**
 * The counters.
 *
 * A module-level map is safe here in a way it would not be for a session cache: the
 * only thing in it is a count keyed by an address, there is no user data, and a leak
 * between two callers would at worst let one person spend another's budget. The
 * thing that a module-level cache *must* never hold is a resolved identity, and this
 * holds none — see the `getAppContext` note in `features/session/lib/guards.ts` for
 * the same distinction.
 *
 * Bounded by {@link MAX_TRACKED_KEYS}. An endpoint keyed on an attacker-controlled
 * header is a memory-exhaustion target without a cap: every distinct forged value
 * would otherwise add an entry that lives for the whole window.
 */
const windows = new Map<string, Window>();

/**
 * How many distinct keys are remembered.
 *
 * Chosen to be comfortably larger than the number of legitimate concurrent signups
 * from a single NAT gateway — offices share one public address, so an office of two
 * hundred people behind one router is a hundred and fifty different people on one
 * key, not two hundred keys — while staying small enough that the map cannot grow
 * without bound.
 *
 * On overflow the map is cleared rather than evicting individual entries. Eviction
 * would need a policy (oldest first, or by window end) and getting it wrong
 * reintroduces the problem; a clear gives every caller a fresh budget at the cost of
 * letting an attacker reset everyone's, which they could achieve anyway with a
 * single forged header.
 */
const MAX_TRACKED_KEYS = 10_000;

/**
 * Count one request against `key`, and say whether it is allowed.
 *
 * A **fixed window**, not a token bucket or a sliding log. Fixed windows are
 * trivially predictable at the boundary — a caller can send `limit` requests at the
 * last millisecond of one window and `limit` at the first millisecond of the next —
 * and for this endpoint that trade is acceptable: the expensive abuse is *sustained*
 * sign-up volume and confirmation-email spam, neither of which benefits meaningfully
 * from a double burst at a boundary. A sliding-window log would fix the burst and
 * cost an allocation per request to do it.
 */
export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitVerdict {
  const now = options.now ?? Date.now();

  if (windows.size >= MAX_TRACKED_KEYS && !windows.has(key)) {
    windows.clear();
  }

  const existing = windows.get(key);

  // No window, or the previous one has elapsed: start a fresh one. The `>=` on
  // expiry rather than `>` matters at exactly `resetsAt`, where a request belongs
  // to the new window and must not be counted against the old one.
  if (!existing || now >= existing.resetsAt) {
    const resetsAt = now + options.windowMs;
    windows.set(key, { count: 1, resetsAt });
    return { allowed: true, remaining: options.limit - 1, resetsAt };
  }

  if (existing.count >= options.limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetsAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, remaining: options.limit - existing.count, resetsAt: existing.resetsAt };
}

/**
 * Clear every counter.
 *
 * Exists for tests. Not exported to the application: a reset in production would
 * make the limit meaningless, and there is no legitimate reason to want one.
 */
export function resetRateLimits(): void {
  windows.clear();
}

/**
 * The limits applied to the public onboarding routes.
 *
 * Named constants rather than inline numbers at the call sites, because the two
 * numbers a reader most needs to compare — this one and the retry window — live next
 * to each other here, and the reasoning for the *ratio* between them is specific to
 * this pair.
 */
export const ONBOARDING_LIMITS = {
  /**
   * Organization creation: 5 per hour per address.
   *
   * A real organization is created by one person, once. A generous multiple of that
   * covers a shared office address behind a NAT and a person who genuinely failed
   * validation a few times, while stopping a script that walks a list of names.
   */
  createOrganization: { limit: 5, windowMs: 60 * 60 * 1000 } as const,

  /**
   * Confirmation-email resend: 3 per hour per address *and* per email address.
   *
   * Keyed on both because the abuse this guards against is spraying mail at other
   * people's addresses. An address-only limit would cap one person's own inbox at
   * three and still let them mail anybody else in the country; an email-only limit
   * would let one caller use a fresh address each time. Both keys are required to
   * pass, so the limit has to be evaded on two axes at once.
   */
  resendVerification: { limit: 3, windowMs: 60 * 60 * 1000 } as const,
} as const;

/**
 * The caller's network address, for rate-limiting purposes.
 *
 * `x-forwarded-for` may be a comma-separated chain, the leftmost entry being the
 * original client as the outermost proxy recorded it. The leftmost is the most
 * useful for this purpose — a later entry is our own infrastructure, so every
 * request through it shares that value and the limit would be global rather than
 * per-caller.
 *
 * Returns a stable non-address string when no header is present, rather than
 * `"unknown"`, so that a deployment stripping the header still gets a *shared*
 * bucket instead of no limit: every such caller collides, which is the safe
 * direction for a limit to fail.
 */
export function identifyRequester(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const [first] = forwarded.split(",");
    const candidate = first?.trim();
    if (candidate) return candidate;
  }

  return headers.get("x-real-ip")?.trim() || "unidentified";
}
