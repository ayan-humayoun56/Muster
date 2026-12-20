import {
  ArrowRight,
  Database,
  Fingerprint,
  KeyRound,
  Layers,
  Lock,
  MonitorSmartphone,
  ScrollText,
  Server,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FINAL_CTA, TRUST, TRUST_LAYERS } from "../content/landing-copy";
import { Container, Section } from "./primitives";

/** Icons are decorative; each principle carries its own heading and text. */
const PRINCIPLE_ICONS = [
  ShieldCheck,
  Lock,
  KeyRound,
  ScrollText,
  Fingerprint,
  Database,
] as const;

/**
 * Per-principle accent, keyed by principle title. `chip` tints the icon
 * container and `edge` colours the left rule that appears on hover. Amber is
 * used as a fill and an edge only; the heading and body text stay on the
 * foreground/muted pairings that already pass AA.
 */
const PRINCIPLE_ACCENTS: Record<
  (typeof TRUST.principles)[number]["title"],
  { chip: string; edge: string }
> = {
  "Organization-level isolation": { chip: "bg-tint-sky", edge: "bg-edge-sky" },
  "Role-based access": { chip: "bg-tint-amber", edge: "bg-amber" },
  "Secure authentication": { chip: "bg-tint-slate", edge: "bg-navy" },
  "Auditable changes": { chip: "bg-tint-green", edge: "bg-edge-green" },
  "Privacy-conscious analysis": { chip: "bg-tint-amber", edge: "bg-edge-amber" },
  "The database is the source of truth": { chip: "bg-tint-sky", edge: "bg-navy" },
};

/** One icon per defence-in-depth layer, keyed by layer title. */
const LAYER_ICONS: Record<(typeof TRUST_LAYERS)[number]["title"], LucideIcon> = {
  Interface: MonitorSmartphone,
  Server,
  Database,
};

/**
 * Trust section.
 *
 * Describes how Muster is actually built rather than asserting certifications
 * that do not exist yet. The closing note makes that boundary explicit.
 */
export function TrustSection() {
  return (
    <Section id="security" aria-labelledby="trust-heading" padding="spacious">
      <Container>
        {/*
          Two-column hero: the argument on the left, a defence-in-depth
          diagram on the right. The layers restate the architecture the
          specification already commits to, so nothing here is a new claim.
        */}
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5" data-reveal>
            <p className="text-meta uppercase tracking-[0.14em] text-muted-foreground">
              {TRUST.eyebrow}
            </p>
            <h2
              id="trust-heading"
              className="mt-4 text-balance text-title text-foreground"
            >
              {TRUST.headline}
            </h2>
            <p className="mt-6 text-pretty text-lead text-muted-foreground">
              {TRUST.description}
            </p>

            <div className="mt-8 flex items-start gap-4 rounded-xl border border-amber/35 bg-tint-amber p-5">
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-navy"
              >
                <Layers strokeWidth={1.75} className="size-5" />
              </span>
              <p className="text-small text-muted-foreground">
                <span className="font-medium text-foreground">
                  Defence in depth.
                </span>{" "}
                Three independent layers have to agree before a record is
                returned. Removing the interface would not grant access.
              </p>
            </div>
          </div>

          {/* Defence-in-depth stack */}
          <ol className="flex flex-col lg:col-span-7" data-reveal>
            {TRUST_LAYERS.map((layer, index) => {
              const Icon = LAYER_ICONS[layer.title];
              const last = index === TRUST_LAYERS.length - 1;

              return (
                <li
                  key={layer.step}
                  data-reveal
                  data-reveal-delay={index * 110}
                  className="group relative flex gap-5 pb-5 last:pb-0 sm:gap-6 sm:pb-6"
                >
                  {/* Connector between layers, with a travelling accent. */}
                  {!last ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-14 bottom-0 left-[1.375rem] w-px bg-border sm:left-[1.625rem]"
                    >
                      <span className="pulse-soft absolute -top-1 -left-px h-8 w-px bg-amber" />
                    </span>
                  ) : null}

                  <span
                    aria-hidden="true"
                    className="relative z-10 flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-navy transition-[background-color,color,border-color] duration-300 ease-out group-hover:border-navy group-hover:bg-navy group-hover:text-primary-foreground sm:size-13"
                  >
                    <Icon strokeWidth={1.75} className="size-5" />
                  </span>

                  {/*
                    Padding is constant and only colour changes on hover.
                    Toggling padding here would resize the row and shift the
                    whole stack under the pointer.
                  */}
                  <div className="flex flex-1 flex-col gap-1.5 rounded-xl border border-transparent py-3 pr-4 pl-5 transition-colors duration-300 group-hover:border-border group-hover:bg-card">
                    <div className="flex items-baseline gap-3">
                      <span className="text-meta tabular-nums text-status-warning">
                        {layer.step}
                      </span>
                      <h3 className="text-lead font-medium text-foreground">
                        {layer.title}
                      </h3>
                    </div>
                    <p className="text-small text-muted-foreground">{layer.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Supporting principles */}
        <ul className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:mt-20 lg:grid-cols-3">
          {TRUST.principles.map((principle, index) => {
            const Icon = PRINCIPLE_ICONS[index] ?? ShieldCheck;
            const accent = PRINCIPLE_ACCENTS[principle.title];

            return (
              <li
                key={principle.title}
                data-reveal
                data-reveal-delay={(index % 3) * 90}
                className="group relative flex flex-col gap-3 bg-card p-7 transition-colors duration-300 ease-out hover:bg-accent/50 lg:p-8"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0 left-0 w-1 origin-top scale-y-0 transition-transform duration-300 ease-out",
                    "group-hover:scale-y-100",
                    accent.edge,
                  )}
                />
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      accent.chip,
                    )}
                  >
                    <Icon
                      strokeWidth={1.75}
                      className="size-4.5 text-navy transition-transform duration-300 ease-out group-hover:scale-110"
                    />
                  </span>
                  <h3 className="text-body font-medium text-foreground">
                    {principle.title}
                  </h3>
                </span>
                <p className="text-small text-muted-foreground">{principle.body}</p>
              </li>
            );
          })}
        </ul>

        <p className="mt-8 text-small text-muted-foreground">{TRUST.note}</p>
      </Container>
    </Section>
  );
}

/**
 * Closing call to action.
 *
 * The status line is deliberate: the product has no authentication flow yet,
 * so the page says so rather than offering a sign-up button that would fail.
 */
export function FinalCta() {
  return (
    <Section id="get-started" aria-labelledby="cta-heading" tone="inverted" padding="spacious">
      <Container width="prose" className="text-center">
        <h2
          id="cta-heading"
          className="text-balance text-title text-primary-foreground sm:text-display sm:leading-[1.1]"
        >
          {FINAL_CTA.headline}
        </h2>

        <p className="mx-auto mt-4 text-balance text-section text-amber sm:text-title sm:leading-[1.2]">
          {FINAL_CTA.subheadline}
        </p>

        <p className="mx-auto mt-6 max-w-xl text-pretty text-lead text-primary-foreground/80">
          {FINAL_CTA.body}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="bg-primary-foreground text-navy hover:bg-primary-foreground/90">
            <Link href={FINAL_CTA.primaryCta.href}>
              {FINAL_CTA.primaryCta.label}
              <ArrowRight aria-hidden="true" strokeWidth={2} className="size-4" />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <a href={FINAL_CTA.secondaryCta.href}>{FINAL_CTA.secondaryCta.label}</a>
          </Button>
        </div>

        <p className="mx-auto mt-6 max-w-lg text-small text-primary-foreground/70">
          {FINAL_CTA.status}
        </p>
      </Container>
    </Section>
  );
}
