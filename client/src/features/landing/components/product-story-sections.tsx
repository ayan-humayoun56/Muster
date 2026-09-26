import {
  Building2,
  Check,
  ClipboardCheck,
  Compass,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

import { MORNING_MUSTER, PERFORMANCE, ROLES } from "../content/landing-copy";
import { MorningMusterMock, PerformanceMock } from "./product-mocks";
import { Container, Section, SectionHeading } from "./primitives";

/**
 * Per-role accent, keyed by role title so that adding a role without both an
 * icon and a colour is a compile error.
 *
 * `tint` fills the icon chip, `rule` is the coloured bar at the top of the
 * card, and `chipOn` is the icon colour while the chip is filled. Every value
 * is a token, and icon-on-tint pairings are the same ones already used for
 * status, so contrast holds in both the resting and hover states.
 */
const ROLE_ACCENTS: Record<
  (typeof ROLES.roles)[number]["title"],
  { tint: string; rule: string; chipOn: string }
> = {
  "Business owners": {
    tint: "bg-tint-amber",
    rule: "bg-amber",
    chipOn: "group-hover:bg-navy",
  },
  Managers: {
    tint: "bg-tint-sky",
    rule: "bg-edge-sky",
    chipOn: "group-hover:bg-navy",
  },
  Employees: {
    tint: "bg-tint-green",
    rule: "bg-edge-green",
    chipOn: "group-hover:bg-navy",
  },
  "HR and operations": {
    tint: "bg-tint-slate",
    rule: "bg-navy",
    chipOn: "group-hover:bg-amber group-hover:text-navy",
  },
};

/**
 * Icon per role, keyed by role title rather than array position so that adding
 * a role without an icon is a compile error instead of a silent `undefined`.
 */
const ROLE_ICONS: Record<(typeof ROLES.roles)[number]["title"], LucideIcon> = {
  "Business owners": Building2,
  Managers: Compass,
  Employees: UserRound,
  "HR and operations": ClipboardCheck,
};

/**
 * Morning Muster.
 *
 * The signature concept, so it gets the navy band: inverted treatment, the
 * product's own briefing component, and a short list of principles rather
 * than a grid of cards.
 */
export function MorningMusterSection() {
  return (
    <Section
      id="morning-muster"
      aria-labelledby="morning-muster-heading"
      tone="inverted"
      padding="spacious"
    >
      <Container>
        <div className="flex flex-col gap-12 lg:flex-row lg:items-center lg:gap-16">
          <div className="flex flex-1 flex-col gap-5">
            <p className="text-meta uppercase tracking-[0.14em] text-primary-foreground/80">
              {MORNING_MUSTER.eyebrow}
            </p>
            <h2
              id="morning-muster-heading"
              className="text-balance text-title text-primary-foreground"
            >
              {MORNING_MUSTER.headline}
            </h2>
            <p className="max-w-xl text-pretty text-body text-primary-foreground/80">
              {MORNING_MUSTER.body}
            </p>

            <ul className="mt-1 flex flex-col gap-2.5">
              {MORNING_MUSTER.principles.map((principle) => (
                <li
                  key={principle}
                  className="flex items-start gap-2.5 text-small text-primary-foreground/90"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-amber"
                  />
                  {principle}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex-1">
            <MorningMusterMock />
          </div>
        </div>
      </Container>
    </Section>
  );
}

/**
 * Performance intelligence.
 *
 * The human-in-the-loop principle is given its own bordered statement so it
 * cannot be mistaken for marketing copy.
 */
export function PerformanceSection() {
  return (
    <Section id="performance" aria-labelledby="performance-heading" padding="spacious">
      <Container>
        <div className="flex flex-col gap-12 lg:flex-row lg:items-center lg:gap-16">
          <div className="order-2 flex-1 lg:order-1">
            <PerformanceMock />
          </div>

          <div className="order-1 flex flex-1 flex-col gap-5 lg:order-2">
            <p className="text-meta uppercase tracking-[0.14em] text-muted-foreground">
              {PERFORMANCE.eyebrow}
            </p>
            <h2
              id="performance-heading"
              className="text-balance text-title text-foreground"
            >
              {PERFORMANCE.headline}
            </h2>
            <p className="max-w-xl text-pretty text-body text-muted-foreground">{PERFORMANCE.body}</p>

            <ul className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PERFORMANCE.observes.map((item) => (
                <li key={item} className="text-small text-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 rounded-xl border border-navy/20 bg-card p-6 sm:p-8 lg:mt-16">
          <p className="text-section font-medium text-navy">{PERFORMANCE.principle}</p>
          <p className="max-w-3xl text-body text-muted-foreground">{PERFORMANCE.principleBody}</p>
        </div>
      </Container>
    </Section>
  );
}

/** Role-based value: four cards, one per audience. */
export function RoleSection() {
  return (
    <Section id="for-teams" aria-labelledby="roles-heading" tone="raised" padding="spacious">
      <Container>
        <SectionHeading
          id="roles-heading"
          eyebrow={ROLES.eyebrow}
          headline={ROLES.headline}
          description="The same records, filtered by what each person is accountable for. Nobody has to ask a colleague for a status update."
          align="center"
          className="mx-auto"
        />

        <ul className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
          {ROLES.roles.map((role, index) => {
            const Icon = ROLE_ICONS[role.title];
            const accent = ROLE_ACCENTS[role.title];

            return (
              <li key={role.title} className="group" data-reveal data-reveal-delay={index * 90}>
                <article className="relative flex h-full flex-col gap-4 overflow-hidden rounded-xl border border-border bg-background p-6 pt-8 transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out group-hover:-translate-y-1 group-hover:border-navy/25 group-hover:bg-card group-hover:shadow-lift group-focus-within:-translate-y-1 group-focus-within:shadow-lift">
                  {/* Brand rule along the top edge; grows on hover. */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-0 top-0 h-1 origin-left scale-x-100 transition-transform duration-300 ease-out",
                      accent.rule,
                    )}
                  />

                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-12 items-center justify-center rounded-xl text-navy",
                      "transition-colors duration-300 ease-out",
                      accent.tint,
                      accent.chipOn,
                      "group-hover:text-primary-foreground",
                    )}
                  >
                    <Icon strokeWidth={1.75} className="size-6" />
                  </span>

                  <h3 className="text-lead font-medium text-foreground">{role.title}</h3>

                  <p className="text-small text-muted-foreground">{role.body}</p>

                  <ul className="mt-auto flex flex-col gap-2 border-t border-border pt-4">
                    {role.focus.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 text-small text-foreground"
                      >
                        <Check
                          aria-hidden="true"
                          strokeWidth={3}
                          className="mt-1 size-3.5 shrink-0 text-status-success"
                        />
                        {point}
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
