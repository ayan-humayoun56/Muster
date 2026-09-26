import type { ReactNode } from "react";

import { Check } from "lucide-react";

import { FEATURES } from "../content/landing-copy";
import { AttendanceMock, TaskMock, VisibilityMock } from "./product-mocks";
import { Container, Section } from "./primitives";

/**
 * Shared feature layout.
 *
 * One component renders all three feature bands. The illustration alternates
 * side between sections so the page has rhythm instead of three identical
 * rows, without any of them inventing their own spacing.
 */
function FeatureSection({
  id,
  eyebrow,
  headline,
  body,
  points,
  illustration,
  illustrationSide,
  tone = "raised",
}: {
  id: string;
  eyebrow: string;
  headline: string;
  body: string;
  points: readonly string[];
  illustration: ReactNode;
  illustrationSide: "left" | "right";
  tone?: "paper" | "raised";
}) {
  const headingId = `${id}-heading`;

  return (
    <Section id={id} aria-labelledby={headingId} tone={tone}>
      <Container>
        <div className="flex flex-col gap-12 lg:flex-row lg:items-center lg:gap-14">
          {illustrationSide === "left" ? (
            <div className="lg:w-7/12" data-reveal>
              {illustration}
            </div>
          ) : null}

          <div
            className="group flex flex-col gap-6 lg:w-5/12"
            data-reveal
            data-reveal-delay={120}
          >
            <p className="text-meta uppercase tracking-[0.14em] text-muted-foreground">
              {eyebrow}
            </p>
            <h2
              id={headingId}
              className="text-balance text-title text-foreground lg:max-w-[18ch]"
            >
              {headline}
            </h2>
            <p className="max-w-xl text-pretty text-body text-muted-foreground">{body}</p>

            <ul className="flex flex-col gap-3.5">
              {points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 text-body text-foreground"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-soft transition-transform duration-300 ease-out group-hover:scale-110"
                  >
                    <Check strokeWidth={3} className="size-3 text-navy" />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>

          {illustrationSide === "right" ? (
            <div className="lg:w-7/12" data-reveal>
              {illustration}
            </div>
          ) : null}
        </div>
      </Container>
    </Section>
  );
}

export function AttendanceSection() {
  return (
    <FeatureSection
      id="attendance"
      eyebrow={FEATURES.attendance.eyebrow}
      headline={FEATURES.attendance.headline}
      body={FEATURES.attendance.body}
      points={FEATURES.attendance.points}
      illustration={<AttendanceMock />}
      illustrationSide="right"
      tone="raised"
    />
  );
}

export function TasksSection() {
  return (
    <FeatureSection
      id="tasks"
      eyebrow={FEATURES.tasks.eyebrow}
      headline={FEATURES.tasks.headline}
      body={FEATURES.tasks.body}
      points={FEATURES.tasks.points}
      illustration={<TaskMock />}
      illustrationSide="left"
      tone="paper"
    />
  );
}

export function VisibilitySection() {
  return (
    <FeatureSection
      id="visibility"
      eyebrow={FEATURES.visibility.eyebrow}
      headline={FEATURES.visibility.headline}
      body={FEATURES.visibility.body}
      points={FEATURES.visibility.points}
      illustration={<VisibilityMock />}
      illustrationSide="right"
      tone="raised"
    />
  );
}
