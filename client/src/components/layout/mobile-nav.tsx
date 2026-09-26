"use client";

import { useState } from "react";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NavLinks } from "@/components/layout/nav-links";
import type { NavigationGroup } from "@/config/navigation";

/**
 * The small-screen application bar and navigation drawer.
 *
 * ## Why this is not the desktop sidebar at a smaller width
 *
 * A sidebar squeezed below `lg` gives every label a truncation, drops the target
 * area under 44px and leaves a hamburger that is the only way out of a menu. So
 * below `lg` the navigation moves into a sheet and the sidebar is removed from the
 * tree entirely rather than hidden with `sr-only` — a hidden sidebar still costs a
 * landmark and a nav in the accessibility tree that the user cannot reach.
 *
 * ## The `md` breakpoint
 *
 * Between `sm` and `lg` the hamburger would sit next to a title with no room for
 * both. Above `md` the bar carries the page's context and the sidebar is gone;
 * below `md` the title is dropped from the bar, because the drawer heading
 * already names where the user is.
 */
export function MobileNav({ groups, title }: { groups: NavigationGroup[]; title: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <div className="flex h-16 items-center gap-2 border-b border-border px-4">
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            aria-label="Open navigation"
          >
            <Menu className="size-5" aria-hidden="true" />
          </Button>
        </SheetTrigger>

        {/*
          `md:hidden` rather than rendering nothing on a phone: the account menu is
          in the bar at every width, and hiding it too would leave no sign-out
          reachable without opening the drawer.
        */}
        <SheetTitle className="min-w-0 flex-1 truncate text-small text-muted-foreground md:hidden">
          {title}
        </SheetTitle>
      </div>

      <SheetContent side="left" className="w-80 p-0" aria-label="Main">
        <SheetHeader className="border-b border-border px-4 py-3">
          <SheetTitle className="text-small">Navigate</SheetTitle>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <NavLinks groups={groups} variant="drawer" onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
