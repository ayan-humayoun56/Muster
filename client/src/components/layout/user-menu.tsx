"use client";

import Image from "next/image";
import Link from "next/link";
import { Bell, LogOut, Settings, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/features/auth/actions/login";
import { PROTECTED_ROUTES } from "@/config/routes";

/**
 * The account menu.
 *
 * ## Why the name is not passed in as a prop
 *
 * The display name is resolved by `resolveDisplayName`, which walks profile →
 * employee record → email local-part. That ordering is a product decision and it
 * belongs in one place. Passing the string from the server would spread the rule
 * across every layout that renders a menu, and the next one would get it wrong.
 */
export function UserMenu({
  displayName,
  email,
  avatarUrl,
  roleLabel,
  unreadCount,
}: {
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  roleLabel: string;
  unreadCount: number;
}) {
  // Zero must not render as "0 notifications" — a badge on every account with an
  // empty inbox trains people to ignore it.
  const badge = unreadCount > 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="min-h-11 gap-2 px-2"
          aria-label={`Account menu for ${displayName}`}
        >
          <span
            className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-center text-meta font-medium text-primary-foreground"
            aria-hidden="true"
          >
            {avatarUrl ? (
              /*
               * `unoptimized` rather than a `remotePatterns` entry in next.config.

               * `avatar_url` is a value the organization controls, and the set of
               * hosts it can point at is not knowable in advance. Allowing the
               * optimizer to fetch arbitrary hosts would turn `/ _next/image` into
               * an open proxy that this deployment fetches on a caller's behalf —
               * an SSRF surface reachable without authentication. The allowlist
               * would also have to be widened every time a tenant used a new
               * provider, which is a config change nobody reviews.

               * At 32px there is nothing to optimise: the original is already close
               * to the size it is drawn at, so the saving would be a few hundred
               * bytes in exchange for a new class of vulnerability.
               */
              <Image
                src={avatarUrl}
                alt=""
                width={32}
                height={32}
                unoptimized
                className="size-full object-cover"
              />
            ) : (
              initialsOf(displayName)
            )}
          </span>

          <span className="hidden min-w-0 flex-col items-start sm:flex">
            <span className="max-w-32 truncate text-small">{displayName}</span>
            <span className="max-w-32 truncate text-meta text-muted-foreground">
              {roleLabel}
            </span>
          </span>

          {badge ? (
            <span className="relative flex size-8 shrink-0 items-center justify-center">
              <Bell className="size-5" aria-hidden="true" />
              <span
                className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-accent-foreground"
                // The count is conveyed by this label, not by the colour of the dot.
                aria-label={`${unreadCount} unread notifications`}
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate text-small text-foreground">{displayName}</span>
          {email ? (
            <span className="truncate text-meta font-normal text-muted-foreground">
              {email}
            </span>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem asChild className="min-h-11">
          <Link href={PROTECTED_ROUTES.profile}>
            <User className="size-4" aria-hidden="true" />
            My profile
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild className="min-h-11">
          <Link href={PROTECTED_ROUTES.notifications}>
            <Bell className="size-4" aria-hidden="true" />
            Notifications
            {badge ? (
              <span className="ml-auto text-meta text-muted-foreground">
                {unreadCount} unread
              </span>
            ) : null}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild className="min-h-11">
          <Link href={PROTECTED_ROUTES.settings}>
            <Settings className="size-4" aria-hidden="true" />
            Settings
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        {/*
          Sign-out is a `<form>` posting a server action, not a link or a
          client-side call. The session cookie is HTTP-only, so there is nothing in
          the browser that *could* clear it — the request has to reach the server
          that can.
        */}
        <form action={logoutAction}>
          <DropdownMenuItem asChild className="min-h-11">
            <button type="submit">
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Up to two initials for the avatar fallback.
 *
 * Falls back to a neutral glyph-free character rather than an empty circle, so
 * the account control never renders as an unexplained dot. "there" — the fallback
 * `resolveDisplayName` can return — would otherwise produce "T", which looks like an
 * initial belonging to a different person.
 */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "·";

  const letters = words.slice(0, 2).map((word) => word[0]);
  return letters.join("").toUpperCase() || "·";
}
