import { describe, expect, it } from "vitest";

import { appUrl, getAppOrigin } from "./app-origin";

/**
 * This module decides where a redirect or an emailed link points. It is a security
 * boundary for one specific reason — see the `appUrl` tests — so the cases below are
 * chosen for what an attacker would try rather than for coverage.
 */

const CONFIGURED = process.env.NEXT_PUBLIC_APP_URL;

describe("getAppOrigin", () => {
  it("uses the configured origin when there is one", () => {
    // `NEXT_PUBLIC_APP_URL` is public by design, so reading it exposes nothing, and
    // it is the only source used: never the request's `Host` header, which is
    // attacker-controlled and is how a password reset link ends up pointing at a
    // domain the attacker owns.
    if (CONFIGURED === undefined) {
      expect(getAppOrigin()).toBe("http://localhost:3000");
      return;
    }

    expect(getAppOrigin()).toBe(CONFIGURED.replace(/\/$/, ""));
  });

  it("never leaves a trailing slash, which would produce a doubled separator", () => {
    // `http://host:3000/` + `/reset-password` is `//reset-password`, which is a
    // protocol-relative URL to a host called `reset-password`.
    expect(getAppOrigin().endsWith("/")).toBe(false);
  });
});

describe("appUrl", () => {
  it("builds an absolute URL inside this application", () => {
    const url = appUrl("/reset-password");

    expect(url.origin).toBe(getAppOrigin());
    expect(url.pathname).toBe("/reset-password");
  });

  it("refuses a protocol-relative path", () => {
    // `new URL("//evil.example", base)` ignores the base entirely and resolves to
    // https://evil.example. A redirect built that way hands a freshly
    // authenticated user — the activation handler has just written their session
    // cookie — to somebody else's site.
    expect(() => appUrl("//evil.example")).toThrow(/application path/);
  });

  it("refuses an absolute URL, for the same reason", () => {
    expect(() => appUrl("https://evil.example")).toThrow(/application path/);
  });

  it("refuses an empty or relative path", () => {
    for (const path of ["", "reset-password", "./reset-password"]) {
      expect(() => appUrl(path), path).toThrow(/application path/);
    }
  });

  it("keeps a query string and a fragment the caller supplied", () => {
    // The activation handler appends `?state=…` to the result, so this has to be a
    // real URL object rather than string concatenation.
    const url = appUrl("/activate-account");
    url.searchParams.set("state", "expired");

    expect(url.href).toBe(`${getAppOrigin()}/activate-account?state=expired`);
  });
});
