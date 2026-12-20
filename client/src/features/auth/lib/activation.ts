import { z } from "zod";

/**
 * The invitation link, parsed.
 *
 * ## Why the link is read this way
 *
 * An organization invitation is sent by the auth server with a one-time
 * `token_hash` and a token type. The two are exchanged for a session by
 * `verifyOtp`, after which the recipient is authenticated and can be shown a
 * password form.
 *
 * This deliberately uses the **token-hash** shape rather than the implicit-flow
 * `#access_token=…` fragment, and the reason is where it has to be read. A fragment
 * is never sent to the server, so a Server Component cannot see it — handling it
 * requires shipping the token to the browser in JavaScript and exchanging it there.
 * A `token_hash` in the query string is visible to the server, so the exchange
 * happens server-side, the session is written straight into an httpOnly cookie, and
 * the token never reaches client JavaScript at all.
 *
 * ## What this module deliberately does not do
 *
 * It does not create invitations, and it does not decide who may receive one.
 * `token_hash` is a credential: anyone holding one can activate the account it
 * belongs to. That is why it is only ever read from a URL the auth server
 * generated, exchanged immediately, and never logged, never stored, and never
 * echoed into a page.
 */

/**
 * Token types this application accepts.
 *
 * An allowlist, and the reason is type confusion rather than caution about which
 * flows are convenient. `verifyOtp` dispatches on this string, so a value taken
 * straight from the query string would let a caller pick the token class being
 * presented — `magiclink` or `email_change` as readily as `invite`. Each carries
 * different preconditions about which identity the session should end up being.
 * A name outside this list is rejected before the exchange, so an unexpected value
 * cannot be forwarded to the auth server at all.
 *
 * `invite` is the organization's first-account invitation. `recovery` is included
 * because an administrator who resends a link, or a user who was already
 * provisioned and asked to set a password, both legitimately arrive here.
 * `signup` and `email_change` are absent: this product has no self-service signup,
 * and a change of email address is an account-security action with its own
 * confirmation flow.
 */
export const ACTIVATION_TOKEN_TYPES = ["invite", "recovery"] as const;

export type ActivationTokenType = (typeof ACTIVATION_TOKEN_TYPES)[number];

const tokenTypeSchema = z.enum(ACTIVATION_TOKEN_TYPES);

/**
 * A `token_hash` as Supabase emits it.
 *
 * Bound to 255 characters because the value is a base64url-encoded 32-byte digest;
 * anything materially longer is not one. The point of the length ceiling is to stop
 * an arbitrary multi-kilobyte string from being forwarded to the auth server on
 * every visit to a URL someone has bookmarked. The character class is permissive on
 * purpose — rejecting an unfamiliar-but-valid base64 variant would break activation
 * for real users, and the auth server is the authority on token validity anyway.
 */
const tokenHashSchema = z
  .string()
  .trim()
  .min(1, "This activation link is missing its token.")
  .max(255, "This activation link is not valid.")
  .regex(/^[A-Za-z0-9_-]+$/, "This activation link is not valid.");

export type ActivationLink =
  | { ok: true; tokenHash: string; type: ActivationTokenType }
  | { ok: false; reason: "missing" | "invalid" };

/**
 * Read an activation link out of a search-parameter bag.
 *
 * Every value comes from the URL, so every value is attacker-controlled and
 * nothing here is trusted: the token is shape-checked before it is sent anywhere,
 * and the type is matched against a closed list.
 *
 * `missing` and `invalid` are separated because they mean different things to the
 * reader. A URL with no parameters at all is someone navigating to the screen
 * directly, or an old bookmark — nothing has gone wrong and the page should say
 * what the screen is for. A URL carrying a broken or unrecognised token is a link
 * that has expired or been tampered with, and that needs the "ask for a new one"
 * message instead.
 */
export function parseActivationLink(
  params: Record<string, string | string[] | undefined>,
): ActivationLink {
  // A repeated parameter arrives as an array. Joining it would produce a value that
  // happens to satisfy the pattern while addressing no real token, so the first
  // value is taken — and the auth server rejects it, which is the correct outcome.
  const one = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const rawToken = one("token_hash");
  const rawType = one("type");

  if (rawToken === undefined && rawType === undefined) {
    return { ok: false, reason: "missing" };
  }

  const tokenHash = tokenHashSchema.safeParse(rawToken ?? "");
  const type = tokenTypeSchema.safeParse(rawType);

  if (!tokenHash.success || !type.success) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, tokenHash: tokenHash.data, type: type.data };
}
