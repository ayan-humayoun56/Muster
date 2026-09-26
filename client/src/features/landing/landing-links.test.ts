import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  FINAL_CTA,
  FOOTER,
  HERO,
  LANDING_NAV,
} from "@/features/landing/content/landing-copy";
import { APP_ROUTES, AUTH_ROUTES, PROTECTED_ROUTES } from "@/config/routes";
import { sanitizeRedirectTarget } from "@/config/redirect";

/**
 * The landing page's links into the application.
 *
 * These CTAs are the only route into the product for a visitor, so the failure this
 * guards against is specific: a copy change pointing a "Sign in" button at an anchor
 * that no longer exists, or at a path with no page behind it. TypeScript cannot catch
 * it — a string in a content object satisfies every type there is — and it reaches
 * production as a button that goes nowhere.
 *
 * The other direction matters just as much: an internal destination must survive
 * `sanitizeRedirectTarget`. The sanitiser is applied to the `redirectTo` query
 * parameter, and a route the sanitiser rejects is a route a returning user cannot be
 * sent back to after signing in. A new route added here would otherwise be
 * unreachable by deep link.
 */

/** Every link on the page, with the group it came from. */
const ALL_LINKS: readonly { group: string; label: string; href: string }[] = [
  ...LANDING_NAV.links.map((link) => ({ group: "nav", ...link })),
  { group: "nav.cta", ...LANDING_NAV.primaryCta },
  { group: "hero.cta", ...HERO.primaryCta },
  { group: "hero.secondary", ...HERO.secondaryCta },
  { group: "final.cta", ...FINAL_CTA.primaryCta },
  { group: "final.secondary", ...FINAL_CTA.secondaryCta },
  ...FOOTER.groups.flatMap((group) =>
    group.links.map((link) => ({ group: `footer.${group.title}`, ...link })),
  ),
];

const isFragment = (href: string) => href.startsWith("#");
const isInternal = (href: string) => href.startsWith("/");

describe("landing page links", () => {
  it("separates cleanly into fragments and internal paths", () => {
    // Anything that is neither a same-page fragment nor a same-origin path is either
    // a typo or an off-site link, and both deserve a deliberate decision.
    for (const link of ALL_LINKS) {
      const wellFormed = isFragment(link.href) || isInternal(link.href);

      expect(wellFormed, `${link.group} "${link.label}" → ${link.href}`).toBe(true);
    }
  });

  it("points every internal link at a route that exists", () => {
    const known = new Set<string>([
      APP_ROUTES.home,
      ...Object.values(AUTH_ROUTES),
      ...Object.values(PROTECTED_ROUTES),
    ]);

    for (const link of ALL_LINKS.filter((entry) => isInternal(entry.href))) {
      expect(known, `${link.group} "${link.label}" → ${link.href}`).toContain(
        link.href,
      );
    }
  });

  it("points every fragment at an id that exists on the page", () => {
    // The ids are read out of the component sources rather than kept in a list here.
    // A hand-maintained list would be one more thing to forget when a section is
    // renamed, and it would fail in exactly the case the test exists to catch: the
    // link updated, the section not.
    const ids = collectLandingAnchors();

    expect(ids.length).toBeGreaterThan(0);

    for (const link of ALL_LINKS.filter((entry) => isFragment(entry.href))) {
      const target = link.href.slice(1);
      expect(ids, `${link.group} "${link.label}" → ${link.href}`).toContain(target);
    }
  });
});

describe("the call to action", () => {
  it("leads to sign-in from every position on the page", () => {
    // A visitor has one job. Whatever they click — nav, hero, footer — they should
    // end up at the same place, and it should be the place they can actually act.
    expect(LANDING_NAV.primaryCta.href).toBe(AUTH_ROUTES.login);
    expect(HERO.primaryCta.href).toBe(AUTH_ROUTES.login);
    expect(FINAL_CTA.primaryCta.href).toBe(AUTH_ROUTES.login);
  });

  it("offers sign-in rather than sign-up", () => {
    // There is no self-service registration: accounts are created by an
    // administrator. A "Create an account" button would lead to a screen that cannot
    // exist, and would tell visitors the product is unreachable.
    for (const cta of [LANDING_NAV.primaryCta, HERO.primaryCta, FINAL_CTA.primaryCta]) {
      expect(cta.label.toLowerCase()).not.toContain("sign up");
      expect(cta.label.toLowerCase()).not.toContain("register");
      expect(cta.label.toLowerCase()).not.toContain("create an account");
    }
  });

  it("keeps the secondary action on the page", () => {
    // The secondary CTA is "see how it works". It must stay a fragment: someone who
    // has not signed in yet is being given information, not a login form.
    expect(isFragment(HERO.secondaryCta.href)).toBe(true);
    expect(isFragment(FINAL_CTA.secondaryCta.href)).toBe(true);
  });

  it("states honestly that accounts are created by an administrator", () => {
    // The reason the CTA says "Sign in". Without this line a visitor concludes the
    // product is invite-only and there is no way in, which is exactly the wrong
    // conclusion for someone who *has* been invited.
    expect(FINAL_CTA.status.toLowerCase()).toContain("administrator");
    expect(FINAL_CTA.status.toLowerCase()).toContain("sign in");
  });

  it("is reachable again after a sign-in detour", () => {
    // If a deep link required authentication, the sanitiser has to accept the
    // destination or the user lands on the dashboard instead. Signing in and arriving
    // somewhere is the flow; being silently redirected home is not.
    for (const route of Object.values(PROTECTED_ROUTES)) {
      expect(sanitizeRedirectTarget(route), `${route} is not recoverable`).toBe(route);
    }
  });
});

/**
 * Every anchor target declared by the landing page.
 *
 * The sources are read from disk because the ids only exist as JSX attributes — a
 * module's exported value is a function, and its source text is not recoverable at
 * runtime. Reading the files also means the assertion covers the whole feature,
 * including a section added in a file this test never imports.
 */
function collectLandingAnchors(): string[] {
  const roots = [
    new URL("./components/", import.meta.url),
    new URL("../../app/page.tsx", import.meta.url),
  ];

  const ids = new Set<string>();

  for (const root of roots) {
    for (const file of sourceFilesUnder(root)) {
      const source = readFileSync(file, "utf8");

      // Only `id="…"` counts as a declaration. A bare `id` in the content module is
      // a *reference* (`href="#…"`), and treating those as declarations would make
      // this test pass for any link pointing at a link.
      for (const match of source.matchAll(/\bid="([a-z][a-z0-9-]*)"/g)) {
        const id = match[1];
        if (id) ids.add(id);
      }
    }
  }

  return [...ids];
}

function sourceFilesUnder(root: URL): string[] {
  if (!existsSync(root)) return [];

  const stats = statSync(root);
  if (stats.isFile()) return [fileURLToPath(root)];

  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const child = new URL(`${entry.name}${entry.isDirectory() ? "/" : ""}`, root);
    if (entry.isDirectory()) return sourceFilesUnder(child);
    return entry.name.endsWith(".tsx") ? [fileURLToPath(child)] : [];
  });
}
