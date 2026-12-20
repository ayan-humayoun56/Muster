"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import { Building2, Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { switchOrganizationAction } from "@/features/session/actions/switch-organization";
import { cn } from "@/lib/utils";
import type { Membership } from "@/features/session";

/**
 * One row of the switcher, submitted as a form.
 *
 * `useFormStatus` is the correct way to show pending state for a form action: it
 * reads the state of the enclosing `<form>`, so the row knows it is the one being
 * submitted. A `useTransition` in the parent cannot tell which of N rows was
 * clicked, and would grey out the whole menu.
 */
function SwitchOrganizationButton({ name, isActive }: { name: string; isActive: boolean }) {
  const { pending } = useFormStatus();

  return (
    <DropdownMenuItem asChild>
      <button
        type="submit"
        disabled={isActive || pending}
        aria-current={isActive ? "true" : undefined}
        className={cn("min-h-11 cursor-pointer justify-between gap-2", pending && "opacity-60")}
      >
        <span className="min-w-0 flex-1 truncate text-left">{name}</span>
        {isActive ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
      </button>
    </DropdownMenuItem>
  );
}

/**
 * Organization switcher.
 *
 * ## Why this posts a form rather than updating a client context
 *
 * The active organization is a cookie the *server* reads. Setting it in the browser
 * would leave the interface showing a tenant the server has not been told about, and
 * the first query would be scoped to the old one — a mismatch that reads as a
 * permissions bug and is genuinely hard to diagnose.
 *
 * So the trigger is a `<form>` posting to a server action. The action re-checks
 * membership, writes the cookie and redirects, and the whole shell re-renders from
 * the new context. There is no optimistic switch that would need rolling back.
 *
 * ## Why the membership list is passed in
 *
 * `Membership[]` is a plain object array, so it crosses the server/client boundary
 * intact. The permission `Set` deliberately does not: the client never computes
 * what it may show, it renders what the server decided.
 */
export function OrganizationSwitcher({
  memberships,
  activeOrganizationId,
  activeOrganizationName,
}: {
  memberships: Membership[];
  activeOrganizationId: string;
  activeOrganizationName: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // A control with nothing to switch between would imply a choice exists. One
  // membership is shown as a static label instead of a menu with a single dead row.
  if (memberships.length < 2) {
    return (
      <div className="flex items-center gap-2 px-3 py-2">
        <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate text-small text-muted-foreground">
          {activeOrganizationName}
        </span>
      </div>
    );
  }

  return (
    <div className="px-3 py-2">
      <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-auto min-h-11 w-full justify-start gap-2 px-2 py-1.5 text-left"
            aria-label={`Active organization: ${activeOrganizationName}. Change organization`}
          >
            <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-small">
              {activeOrganizationName}
            </span>
            <ChevronsUpDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Organization</DropdownMenuLabel>
          <DropdownMenuSeparator />

          {memberships.map(({ organization }) => (
            <form key={organization.id} action={switchOrganizationAction}>
              <input type="hidden" name="organizationId" value={organization.id} />
              {/* Staying on the current path keeps a switch from teleporting someone
                  out of a screen they are working in. The action re-validates that
                  this is a same-origin path before using it. */}
              <input type="hidden" name="redirectTo" value={pathname} />

              <SwitchOrganizationButton
                name={organization.name}
                isActive={organization.id === activeOrganizationId}
              />
            </form>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
