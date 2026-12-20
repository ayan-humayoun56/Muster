import Image from "next/image";
import Link from "next/link";

import { siteConfig } from "@/config/site";
import { APP_ROUTES } from "@/config/routes";
import { Button } from "@/components/ui/button";
import { LANDING_NAV } from "../content/landing-copy";
import { MobileNav } from "./mobile-nav";

/**
 * Sticky site header.
 *
 * The background is the solid brand paper rather than a translucent blur:
 * the logo artwork carries its own `#F9F9F5` background, so a transparent
 * header would draw a visible rectangle around it.
 */
export function LandingNavbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-6 px-5 sm:px-6 lg:px-8">
        <Link
          href={APP_ROUTES.home}
          className="flex min-h-11 shrink-0 items-center rounded-sm"
          aria-label={`${siteConfig.name} home`}
        >
          <Image
            src={siteConfig.branding.logo}
            alt={siteConfig.name}
            width={897}
            height={194}
            priority
            className="h-7 w-auto sm:h-8"
          />
        </Link>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {LANDING_NAV.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-small text-muted-foreground transition-[color,background-color] duration-200 ease-out hover:bg-secondary hover:text-foreground"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {/*
            `Link` because the CTA is a real route now. The section links above stay
            anchors: `#fragment` is a document reference, not a path.
          */}
          <Button asChild className="hidden md:inline-flex">
            <Link href={LANDING_NAV.primaryCta.href}>{LANDING_NAV.primaryCta.label}</Link>
          </Button>
          <MobileNav links={LANDING_NAV.links} cta={LANDING_NAV.primaryCta} />
        </div>
      </div>
    </header>
  );
}
