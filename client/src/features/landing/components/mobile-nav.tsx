"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { cn } from "@/lib/utils";

export type NavLink = { label: string; href: string };

/**
 * Mobile navigation disclosure.
 *
 * This is a dropdown anchored to the header rather than a modal dialog, so
 * page content stays scrollable and reachable while it is open. It is a
 * single client component; the rest of the navigation is server-rendered.
 */
export function MobileNav({
  links,
  cta,
}: {
  links: readonly NavLink[];
  cta: NavLink;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Escape closes the menu and returns focus to the trigger.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Growing past the mobile breakpoint reveals the desktop links, so the
  // open panel is dismissed rather than left floating.
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    function onChange(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return (
    <div className="relative md:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-lg border border-border",
          "bg-card text-foreground transition-colors duration-200",
          "hover:bg-secondary active:bg-secondary",
        )}
      >
        {open ? (
          <X aria-hidden="true" strokeWidth={2} className="size-5" />
        ) : (
          <Menu aria-hidden="true" strokeWidth={2} className="size-5" />
        )}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>

      {open ? (
        <div
          id={panelId}
          // The positioning wrapper is only as wide as the trigger button, so
          // `inset-x-0` would clamp the panel to 44px. Anchoring to the right
          // edge with an explicit width makes it span the header instead.
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-72 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-xl border border-border bg-card p-2 shadow-float motion-fade"
        >
          <ul className="flex flex-col">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-3 text-body text-foreground",
                    "transition-colors duration-200 hover:bg-secondary",
                  )}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          {/*
            `Link` rather than `<a>`: the CTA now targets a real route, and an
            anchor would discard the whole page and re-download the bundle to reach
            it. The section links above stay anchors — `#fragment` is exactly what they
            are, and handing one to the router would ask it to navigate to a path.
          */}
          <Link
            href={cta.href}
            onClick={() => setOpen(false)}
            className={cn(
              "mt-1 flex min-h-11 items-center justify-center rounded-lg bg-navy px-4",
              "text-body font-medium text-primary-foreground transition-colors duration-200",
              "hover:bg-navy-hover",
            )}
          >
            {cta.label}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
