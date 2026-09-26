"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import type { NavigationGroup } from "@/config/navigation";

/**
 * Navigation links with active-state tracking.
 *
 * ## Why filtering happens on the server
 *
 * The caller passes groups that have already been filtered against the user's
 * permissions. A `Set` cannot cross the server/client boundary, and sending the
 * whole permission set to the browser to filter there would mean shipping the
 * authorization model into a bundle where anyone can read it and then call the
 * same functions. Filtering server-side keeps the client dumb: it renders what it
 * is told.
 *
 * This is a UX affordance, not a control. The page behind each link runs its own
 * `requirePermission`, and the database filters the data.
 *
 * ## Active-state matching
 *
 * A path is active when it equals the link or sits beneath it, compared on
 * segment boundaries. A plain `startsWith` would light up "My tasks" while the user
 * is on `/my-work/attendance`, because one path is a prefix of the other.
 */
export function NavLinks({
  groups,
  onNavigate,
  variant = "sidebar",
}: {
  groups: NavigationGroup[];
  /** Called after a link is followed. Used to close the mobile drawer. */
  onNavigate?: (() => void) | undefined;
  variant?: "sidebar" | "drawer";
}) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <nav key={group.label} aria-label={group.label} className="flex flex-col gap-1">
          <p className="px-3 pb-1 text-meta font-medium text-muted-foreground">
            {group.label}
          </p>

          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const isActive = isPathActive(pathname, item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center rounded-lg px-3 text-small transition-[color,background-color] duration-200",
                      // Active is signalled by weight, a left rule and a fill —
                      // never by colour alone, so it survives a monochrome display
                      // and is not the only cue a screen reader relies on.
                      isActive
                        ? "bg-secondary font-medium text-foreground before:absolute before:left-0 before:h-6 before:w-0.5 before:rounded-full before:bg-primary"
                        : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                      variant === "sidebar" && "relative",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ))}
    </div>
  );
}

/** Whether `pathname` is `href` or a descendant of it, on segment boundaries. */
export function isPathActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
