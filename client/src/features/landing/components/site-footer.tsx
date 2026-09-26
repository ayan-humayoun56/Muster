import Image from "next/image";
import Link from "next/link";

import { siteConfig } from "@/config/site";
import { APP_ROUTES } from "@/config/routes";
import { FOOTER } from "../content/landing-copy";
import { Container } from "./primitives";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-background">
      <Container width="wide" className="py-12 lg:py-16">
        <div className="flex flex-col gap-10 lg:flex-row lg:justify-between lg:gap-16">
          <div className="flex max-w-md flex-col gap-4">
            <Link href={APP_ROUTES.home} className="flex min-h-11 w-fit items-center rounded-sm">
              <Image
                src={siteConfig.branding.logo}
                alt={siteConfig.name}
                width={897}
                height={194}
                className="h-7 w-auto"
              />
            </Link>
            <p className="text-small text-muted-foreground">{FOOTER.description}</p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3 sm:gap-12">
            {FOOTER.groups.map((group) => (
              <div key={group.title} className="flex flex-col gap-3">
                {/*
                  Group labels are visual captions, not page sections, so they
                  are not headings. Labelling each list keeps the grouping
                  available to assistive tech without adding three more
                  level-2 entries to the document outline.
                */}
                <p className="text-meta uppercase tracking-[0.14em] text-foreground">
                  {group.title}
                </p>
                <ul className="flex flex-col gap-2" aria-label={group.title}>
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-small text-muted-foreground transition-[color,transform] duration-200 ease-out hover:translate-x-1 hover:text-foreground"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-meta text-muted-foreground">
            &copy; {year} {siteConfig.name}. All rights reserved.
          </p>

          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {FOOTER.legal.map((item) => (
              <li key={item.label}>
                {/*
                  Privacy and Terms are marked as not yet written. They are
                  rendered as plain text with an explicit note rather than as
                  links, so the page does not advertise documents that do not
                  exist.
                */}
                <span className="inline-flex items-center gap-1.5 text-meta text-muted-foreground">
                  {item.label}
                  <span className="rounded-full bg-muted px-2 py-0.5 text-meta text-muted-foreground">
                    Soon
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </footer>
  );
}
