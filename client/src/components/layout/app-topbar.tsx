"use client";

import { usePathname } from "next/navigation";

import { UserMenu } from "@/components/layout/user-menu";
import { MobileNav } from "@/components/layout/mobile-nav";
import { allNavigationItems } from "@/config/navigation";
import type { NavigationGroup } from "@/config/navigation";

/**
 * The application bar.
 *
 * ## Why the current page's name is derived, not passed
 *
 * A title is navigation context, and the navigation model is the thing that already
 * knows it. Resolving the label here means a new page gets a correct bar the moment
 * it is added to the model, and a deep link to a page that is not in the model falls
 * back to the organization name instead of rendering nothing.
 *
 * ## Why the lookup is not filtered by permission
 *
 * A user who can reach `/people/employees` but whose navigation hides the entry —
 * because a rule changed since the page was built — still needs to know which
 * screen they are on. Hiding the label along with the link would leave an
 * unidentifiable page. Permission decides whether they may *be* here; the label
 * only says where they *are*.
 *
 * The bar is a client component only because the account menu and the drawer are.
 */
export function AppTopbar({
  groups,
  fallbackTitle,
  account,
}: {
  groups: NavigationGroup[];
  fallbackTitle: string;
  account: {
    displayName: string;
    email: string | null;
    avatarUrl: string | null;
    roleLabel: string;
    unreadCount: number;
  };
}) {
  const pathname = usePathname();

  const currentLabel = labelForPath(pathname);
  const barTitle = currentLabel ?? fallbackTitle;

  return (
    <div className="flex items-stretch gap-2">
      <div className="lg:hidden">
        <MobileNav groups={groups} title={barTitle} />
      </div>

      <header className="flex min-h-16 min-w-0 flex-1 items-center gap-3 border-b border-border bg-background px-4">
        <p className="min-w-0 flex-1 truncate text-small text-muted-foreground">
          {barTitle}
        </p>

        <UserMenu
          displayName={account.displayName}
          email={account.email}
          avatarUrl={account.avatarUrl}
          roleLabel={account.roleLabel}
          unreadCount={account.unreadCount}
        />
      </header>
    </div>
  );
}

/**
 * The label for an exact path, or the label of the nearest ancestor that has one.
 *
 * The ancestor step matters for sub-pages: `/people/employees/EMP-001` should say
 * "Employees", and without it every detail screen in the application would show a
 * bare URL in the bar.
 */
function labelForPath(pathname: string): string | null {
  const items = allNavigationItems();

  const exact = items.find((item) => item.href === pathname);
  if (exact) return exact.label;

  // Longest prefix first, so `/people/employees` wins over a shorter ancestor.
  const ancestors = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length);

  return ancestors[0]?.label ?? null;
}
