import Image from "next/image";
import type { ReactNode } from "react";

import { siteConfig } from "@/config/site";
import { NavLinks } from "@/components/layout/nav-links";
import type { NavigationGroup } from "@/config/navigation";

/**
 * The persistent desktop navigation column.
 *
 * A server component: it receives groups that were already filtered, so it holds no
 * state and needs no client bundle of its own. The one interactive island inside it
 * — the organization switcher — is passed in as a child, so this file does not need
 * to become a client component just to host it.
 *
 * Its own landmark with its own label, so a screen-reader user can jump past the
 * header straight to navigation, and separately to the content.
 */
export function AppSidebar({
  groups,
  switcher,
}: {
  groups: NavigationGroup[];
  switcher?: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col border-r border-border bg-sidebar">
      <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
        <Image
          src={siteConfig.branding.logo}
          alt={siteConfig.name}
          width={897}
          height={194}
          priority
          className="h-6 w-auto"
        />
      </div>

      {switcher ? <div className="border-b border-border py-1">{switcher}</div> : null}

      {/*
        `min-h-0` is load-bearing. It is what allows this flex child to shrink below
        its content height so the scroll container engages; without it the element
        keeps its full height, `overflow-y-auto` never activates, and the last
        navigation groups become unreachable on a short viewport.
      */}
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4" aria-label="Main">
        <NavLinks groups={groups} />
      </nav>
    </div>
  );
}
