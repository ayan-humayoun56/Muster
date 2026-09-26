import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Chrome for the product illustrations.
 *
 * These are real React components rather than screenshots, so the landing
 * page establishes the product's own visual language and stays sharp at any
 * size. The frame is decorative: everything inside is real text, so screen
 * readers receive the content regardless of the surrounding chrome.
 */

export function MockFrame({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  /** Accessible description of what the illustration depicts. */
  label: string;
}) {
  return (
    <figure
      className={cn(
        // The frame always paints a light `bg-card` surface, so it owns its
        // foreground. Without this the mock inherits `text-primary-foreground`
        // from an inverted navy section and becomes paper-on-paper invisible.
        "group/frame relative overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-float",
        "transition-[transform,box-shadow,border-color] duration-300 ease-out",
        "hover:-translate-y-1 hover:border-navy/20 hover:shadow-lift",
        className,
      )}
    >
      <figcaption className="sr-only">{label}</figcaption>

      {/* Title bar */}
      <div className="flex items-center gap-3 border-b border-border bg-secondary/60 px-4 py-3 transition-colors duration-300 group-hover/frame:bg-secondary">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
        </span>
        <span className="flex items-center gap-2 text-meta text-muted-foreground transition-colors duration-300 group-hover/frame:text-foreground">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-amber" />
          Muster
        </span>
      </div>

      {children}
    </figure>
  );
}

export function MockBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("p-5 sm:p-6", className)}>{children}</div>;
}

/**
 * Label for a region inside a mock frame.
 *
 * Deliberately a paragraph, not a heading. The illustrations sit inside a
 * `figure` with a describing `figcaption`, so their internal labels are part
 * of the picture rather than document sections. Using real headings here would
 * put `h3`s in the outline before the first `h2` and break heading navigation.
 */
export function MockTitle({ children }: { children: ReactNode }) {
  return <p className="text-small font-medium">{children}</p>;
}

/** Titled region inside a mock frame. */
export function MockPanel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("flex flex-col gap-3.5 rounded-lg border border-border bg-card p-5", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <MockTitle>{title}</MockTitle>
        {action}
      </div>
      {children}
    </div>
  );
}

/**
 * Labelled progress meter.
 *
 * The value is exposed as text as well as a bar, so the reading never depends
 * on judging bar length.
 */
export function Meter({
  label,
  value,
  suffix = "%",
}: {
  label: string;
  value: number;
  suffix?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-small text-muted-foreground">{label}</span>
        <span className="text-small font-medium tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <div
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-navy" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/** Compact count + label block, used across the illustrations. */
export function Stat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "inverted";
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span
        className={cn(
          "text-section font-medium tabular-nums",
          tone === "inverted" ? "text-primary-foreground" : "text-foreground",
        )}
      >
        {value}
      </span>
      <span
        className={cn(
          "text-meta",
          tone === "inverted" ? "text-primary-foreground/75" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
      {hint ? (
        <span
          className={cn(
            "text-meta",
            tone === "inverted" ? "text-primary-foreground/60" : "text-muted-foreground",
          )}
        >
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** Caption stating that an illustration uses demonstration data. */
export function DemoNotice({ className }: { className?: string }) {
  return (
    <p className={cn("text-meta text-muted-foreground", className)}>
      Demonstration data. Figures shown are illustrative, not from a real organization.
    </p>
  );
}
