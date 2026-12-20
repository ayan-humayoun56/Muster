import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarCheck, Lock, ShieldCheck } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { siteConfig } from "@/config/site";
import { APP_ROUTES } from "@/config/routes";

/**
 * Frame shared by every unauthenticated screen.
 *
 * ## Why it is split in two at large widths
 *
 * The left panel is the brand statement and the right is the task. On a wide
 * screen a person signing in has one job, and giving half the viewport to a
 * product pitch makes them scroll to reach the form. The panel collapses below
 * `lg` so a phone shows the form first and the brand below it.
 *
 * ## How the form is made to feel considered rather than plain
 *
 * Restraint is what reads as expensive. Nothing here introduces a colour that is
 * not already a token, and nothing moves that has a job:
 *
 *  - The form sits in a raised card rather than floating on bare canvas, so the
 *    eye has one obvious place to land.
 *  - The wash behind it is a radial gradient built from `tint-sky` and
 *    `tint-amber` at low opacity. It uses existing tokens and adds no new hue,
 *    and it is behind the content rather than behind the text, so no contrast
 *    ratio moves.
 *  - The three assurances on the navy band are the substance of the product's
 *    security claim, stated as text with an icon each. Colour is never the only
 *    signal, which is the same rule the rest of the product follows.
 *  - Entrance is a short stagger using the existing `rise-*` utilities, so the
 *    vocabulary matches the landing page instead of inventing a second one.
 *
 * All of it collapses under `prefers-reduced-motion`, which the stylesheet
 * enforces globally.
 */
export function AuthShell({
  title,
  description,
  children,
  note,
  footer,
  benefits,
}: {
  title: string;
  description: string;
  children: ReactNode;
  /**
   * A short reassurance shown under the form.
   *
   * This earns its space rather than filling it. The single most common reason
   * someone cannot complete this screen is arriving without knowing that accounts
   * are created by an administrator, and the alternative is a support conversation
   * about a product that looks like it has registration.
   */
  note?: ReactNode;
  footer?: ReactNode;
  /**
   * Short assurances shown on the brand band. Each is a claim the product can
   * actually keep, so this is a prop rather than a constant: the reset screens
   * have nothing honest to add here.
   */
  benefits?: readonly { icon: typeof ShieldCheck; text: string }[];
}) {
  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-background">
      {/*
        Decorative only. `aria-hidden` because it carries no information, and
        `-z-10` via `isolate` so it cannot sit above the content it backs.
      */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_85%_-10%,var(--color-tint-sky)_0%,transparent_60%),radial-gradient(45rem_35rem_at_0%_110%,var(--color-tint-amber)_0%,transparent_55%)]"
      />

      <div className="grid min-h-dvh lg:grid-cols-2">
        <aside className="relative hidden flex-col justify-between gap-10 overflow-hidden bg-navy px-6 py-10 text-paper sm:px-10 lg:flex lg:px-12">
          {/*
            A single amber hairline, echoing the mark in the logo. It is the only
            place the accent appears on this band, so it reads as a deliberate
            edge rather than as decoration sprayed over the panel.
          */}
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--color-amber),transparent)] opacity-70"
          />

          <BrandMark />

          {/*
            `max-w-lg` rather than a narrower measure. The panel is half the
            viewport, and at 1920 that left a 960px band holding a 448px column of
            text floating in the middle of it. Widening the measure and the leading
            below give the panel something to do at large sizes without adding
            another element to it.
          */}
          <div className="max-w-lg">
            <p className="rise-1 text-meta text-paper/70">{siteConfig.tagline}</p>
            <p className="rise-2 mt-3 text-lead text-paper">
              Attendance, tasks, performance and workforce operations in one place.
            </p>
            <p className="rise-3 mt-4 text-small text-paper/70">
              Your account is managed by your organization. Muster never decides who may
              see what — that is enforced in the database, not in this interface.
            </p>

            {benefits?.length ? (
              <ul className="rise-4 mt-9 flex flex-col gap-4">
                {benefits.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-3 text-small text-paper/80">
                    <Icon
                      aria-hidden="true"
                      strokeWidth={1.75}
                      className="mt-0.5 size-5 shrink-0 text-amber"
                    />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <p className="text-meta text-paper/50">
            &copy; {new Date().getFullYear()} {siteConfig.name}
          </p>
        </aside>

        <main className="flex items-center justify-center px-6 py-10 sm:px-10 lg:py-12">
          <div className="flex w-full max-w-md flex-col gap-6">
            {/*
              On a phone the brand band is hidden, so the wordmark is repeated
              here. Without it there is no way back to the marketing site from a
              sign-in screen on a small screen.
            */}
            <div className="flex justify-center lg:hidden">
              <BrandMark onPaper />
            </div>

            <div className="rise-1 flex flex-col gap-2 text-center lg:text-left">
              <h1 className="text-title text-balance text-foreground">{title}</h1>
              {/*
                `text-body` rather than `text-small`. The description is prose, not
                chrome, and at 16px it read as an aside to a 44px heading on a wide
                monitor. 18px is the scale's body size and keeps the pair in
                proportion.
              */}
              <p className="text-body text-pretty text-muted-foreground">{description}</p>
            </div>

            <Card className="rise-2 shadow-overlay">
              <CardContent className="flex flex-col gap-6 px-6 py-7 sm:px-7">
                {children}
              </CardContent>
            </Card>

            {note ? (
              <div className="rise-3 rounded-lg bg-tint-slate px-4 py-3 text-small text-muted-foreground">
                {note}
              </div>
            ) : null}

            {footer ? (
              <div className="rise-3 text-center text-small text-muted-foreground">
                {footer}
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}

/**
 * The wordmark, on whichever surface it is being placed.
 *
 * The artwork carries its own paper-coloured background, so on the navy band it
 * sits inside a paper-coloured plate rather than showing a visible rectangle
 * around itself. On paper the plate is redundant and dropped.
 */
function BrandMark({ onPaper = false }: { onPaper?: boolean }) {
  return (
    <Link
      href={APP_ROUTES.home}
      className="inline-flex min-h-11 w-fit items-center rounded-sm"
      aria-label={`${siteConfig.name} home`}
    >
      <span
        className={
          onPaper
            ? "inline-flex rounded-sm"
            : "inline-flex rounded-sm bg-paper px-3 py-2 shadow-overlay"
        }
      >
        <Image
          src={siteConfig.branding.logo}
          alt={siteConfig.name}
          width={897}
          height={194}
          priority
          className="h-7 w-auto"
        />
      </span>
    </Link>
  );
}

/**
 * The assurances shown on the sign-in screen's brand band.
 *
 * Each one is checkable against the implementation rather than aspirational, and
 * each is stated as a plain sentence. They are the reasons a person should be
 * willing to type a work email and password into this page.
 */
export const SIGN_IN_BENEFITS = [
  {
    icon: ShieldCheck,
    text: "Access is granted by your organization, never chosen by us.",
  },
  {
    icon: Lock,
    text: "Your session and organization choice are held in HTTP-only cookies.",
  },
  {
    icon: CalendarCheck,
    text: "Your attendance, tasks and history stay yours if you leave.",
  },
] as const;
