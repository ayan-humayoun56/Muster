import type { ReactNode } from "react";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar } from "@/components/layout/app-topbar";
import { OrganizationSwitcher } from "@/components/layout/organization-switcher";
import { visibleNavigation } from "@/config/navigation";
import type { AppContext } from "@/features/session";
import { resolveDisplayName } from "@/features/session";

/**
 * The authenticated application frame.
 *
 * ## What the server decides and the client only renders
 *
 * The context arrives resolved from the database, through the user's own session.
 * Navigation is filtered here — on the server — from the permission set that came
 * out of that context, and what survives crosses into the client as plain data.
 *
 * That is the whole point of the arrangement. The browser is handed no permission
 * set, no membership table and no policy, only "here are the links". If someone
 * edits the payload in devtools they can surface a link; following it still meets a
 * `requirePermission` guard, and the query behind it still meets RLS. The
 * interface's honesty is a convenience; the guards and the database are the
 * control.
 *
 * ## Layout
 *
 * The sidebar is a fixed column and the main area scrolls on its own. One page-level
 * scroll container would carry the navigation off-screen at the bottom of a long
 * roster, which on the screens this application is mostly about is most of the
 * session.
 *
 * ## No live-region announcement for organization changes
 *
 * Switching organizations is a server action followed by a redirect, so it is a
 * navigation: the new page is announced by the browser and the header retitles. A
 * polite live region was tried and removed — it announced on first mount as well as
 * on change, telling an authenticated user their own organization name unprompted,
 * and it fired before the new content had loaded, so it named the old one.
 */
export function AppShell({
  context,
  roleLabel,
  unreadCount,
  children,
}: {
  context: Exclude<AppContext, { status: "unauthenticated" }>;
  roleLabel: string;
  unreadCount: number;
  children: ReactNode;
}) {
  // `visibleNavigation` takes the permission set rather than the context, so the
  // shell does not have to narrow `context` before it can build navigation. A user
  // with no employee record still holds permissions and still gets a usable shell.
  const groups = visibleNavigation(context.permissions);

  const displayName = resolveDisplayName(
    context.user,
    context.profile,
    "employee" in context ? context.employee : null,
  );

  // A user awaiting a membership has no organization, and therefore nothing to
  // switch between. The absence is handled by the caller, which renders an
  // account-state screen instead of this frame.
  const organization = "organization" in context ? context.organization : null;

  return (
    <div className="flex h-dvh overflow-hidden">
      {/*
        Skip link.

        The sidebar and the top bar precede the page content in the DOM, so a
        keyboard user tabs through the whole navigation before reaching what they
        came for. This is the first focusable element in the shell and jumps to
        `<main>`.

        It lives here rather than in the root layout because the target only exists
        here — the marketing page has its own `main`, and a skip link pointing at an
        id that is not on the page is worse than none. Putting it in the shell also
        keeps the marketing page byte-identical.

        `sr-only` rather than `hidden`: `display: none` removes an element from the
        accessibility tree, so a visually-hidden link would be invisible to the
        screen-reader user it exists for. It appears on focus.
      */}
      <a
        href="#main-content"
        className="sr-only rounded-md bg-background px-4 py-3 text-small font-medium text-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      {/*
        Present only at `lg` and up. Below that the drawer in the top bar replaces
        it — see `MobileNav` for why it is a different component rather than a
        narrower sidebar.
      */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <AppSidebar
          groups={groups}
          switcher={
            organization ? (
              <OrganizationSwitcher
                memberships={context.memberships}
                activeOrganizationId={organization.id}
                activeOrganizationName={organization.name}
              />
            ) : null
          }
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar
          groups={groups}
          fallbackTitle={organization?.name ?? "Muster"}
          account={{
            displayName,
            email: context.user.email,
            avatarUrl: context.profile?.avatar_url ?? null,
            roleLabel,
            unreadCount,
          }}
        />

        {/*
          `main` owns the scroll container and the tab order, and carries the
          `id` the skip link above targets. `tabIndex={-1}` lets it receive that
          focus: without it the browser scrolls to the element but focus stays on
          the link, so the next Tab continues from the navigation the user just
          tried to escape.
        */}
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto bg-background focus:outline-none"
        >
          <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
