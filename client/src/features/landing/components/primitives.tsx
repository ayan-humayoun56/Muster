import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Page-width rhythm for the landing page.
 *
 * Every band uses the same container so section edges align down the page.
 * Vertical padding steps between tight and spacious bands to create rhythm
 * without arbitrary per-section spacing.
 */

const WIDTHS = {
  default: "max-w-7xl",
  wide: "max-w-[90rem]",
  prose: "max-w-4xl",
} as const;

type SectionWidth = keyof typeof WIDTHS;

const TONES = {
  /** Warm brand paper, the page default. */
  paper: "bg-background",
  /** White, used to separate adjacent paper bands. */
  raised: "bg-card",
  /** Navy, used sparingly for the two high-emphasis moments.
   *  Remaps `--ring` locally: the default navy focus ring is invisible on a
   *  navy surface (1:1), so focus indicators inside this band use amber, which
   *  measures 6.91:1 against the band. */
  inverted: "bg-navy text-primary-foreground [--ring:#f7a327]",
} as const;

type SectionTone = keyof typeof TONES;

const PADDING = {
  tight: "py-16 sm:py-20",
  default: "py-20 sm:py-24 lg:py-28",
  spacious: "py-24 sm:py-28 lg:py-36",
} as const;

type SectionPadding = keyof typeof PADDING;

export function Container({
  children,
  className,
  width = "default",
}: {
  children: ReactNode;
  className?: string;
  width?: SectionWidth;
}) {
  return (
    <div className={cn("mx-auto w-full px-5 sm:px-6 lg:px-8", WIDTHS[width], className)}>
      {children}
    </div>
  );
}

export function Section({
  children,
  className,
  id,
  tone = "paper",
  padding = "default",
  width = "default",
  "aria-labelledby": ariaLabelledBy,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  tone?: SectionTone;
  padding?: SectionPadding;
  width?: SectionWidth;
  "aria-labelledby"?: string;
  "aria-label"?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      className={cn(PADDING[padding], TONES[tone], className)}
    >
      <Container width={width}>{children}</Container>
    </section>
  );
}

/**
 * Small uppercase label that introduces a section.
 *
 * Amber is used as a background chip with navy text (6.91:1) rather than as
 * text colour, which would only reach 2.05:1.
 */
export function Eyebrow({
  children,
  className,
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  tone?: "default" | "inverted";
}) {
  return (
    <p
      className={cn(
        "mb-4 inline-flex items-center gap-2 text-meta uppercase tracking-[0.14em]",
        tone === "inverted" ? "text-primary-foreground/80" : "text-muted-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          tone === "inverted" ? "bg-amber" : "bg-amber",
        )}
      />
      {children}
    </p>
  );
}

/** Section heading block: eyebrow, headline, optional supporting paragraph. */
export function SectionHeading({
  eyebrow,
  headline,
  description,
  id,
  align = "left",
  tone = "default",
  className,
}: {
  eyebrow?: string;
  headline: string;
  description?: string;
  id: string;
  align?: "left" | "center";
  tone?: "default" | "inverted";
  className?: string;
}) {
  return (
    <div
      data-reveal
      className={cn(
        "flex flex-col gap-4",
        align === "center" && "items-center text-center",
        className,
      )}
    >
      {eyebrow ? <Eyebrow tone={tone}>{eyebrow}</Eyebrow> : null}
      <h2
        id={id}
        className={cn(
          "text-balance text-title",
          tone === "inverted" ? "text-primary-foreground" : "text-foreground",
        )}
      >
        {headline}
      </h2>
      {description ? (
        <p
          className={cn(
            "text-pretty text-lead",
            tone === "inverted" ? "text-primary-foreground/80" : "text-muted-foreground",
            align === "center" ? "max-w-2xl" : "max-w-2xl",
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
