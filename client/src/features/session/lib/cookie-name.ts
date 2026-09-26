/**
 * The name of the cookie that records which organization the user last chose.
 *
 * ## Why this constant is in its own module
 *
 * `ORGANIZATION_COOKIE` is a string. The functions around it are not: setting and
 * reading it needs `next/headers`, which is server-only, and that module is
 * marked `import "server-only"` to make the constraint a build error rather than a
 * review comment.
 *
 * A client component that needs only the name — a server action clearing the cookie
 * on sign-out, say — cannot import from that module. If it did, the whole
 * server-only graph would be pulled into the browser graph and the build would fail
 * on `server.ts`. So the name lives here, with no framework imports at all, and both
 * sides depend on this file instead.
 *
 * This is the same reason a barrel must not re-export both a type and a
 * `server-only` value and then be imported from a client component for the type:
 * the type is erased, but any *value* import in the chain is not.
 */
export const ORGANIZATION_COOKIE = "muster-organization";
