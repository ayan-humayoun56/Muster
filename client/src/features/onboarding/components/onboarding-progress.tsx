"use client";

import { Check } from "lucide-react";

/**
 * The two-step progress indicator.
 *
 * ## Why an ordered list and not a set of styled divs
 *
 * A screen reader needs to be able to say "step 1 of 2, Organization, current" and
 * have that be true. `<ol>` with `<li>` gives the position and the total for free,
 * and `aria-current="step"` on the active item is the only sanctioned way to mark
 * which one you are on. Rebuilding that from `div`s means hand-writing the same
 * information into roles and labels and keeping it correct — and it is the kind of
 * correct that lasts until somebody adds a third step.
 *
 * ## Not colour alone
 *
 * The requirement in `AGENTS.md` §4 and in the accessibility section of the
 * specification is that state is never carried by colour. Each item therefore has a
 * third textual state as well as a colour: **done** steps show a tick *and* carry
 * the word "Completed" in text that only the screen reader sees, while the current
 * step is described as "Current step". The tick is `aria-hidden`, because the word
 * beside it already says it and announcing the glyph as well would be noise.
 *
 * ## Why the completed steps are buttons
 *
 * Going back is a requirement, and it has to work from the keyboard and be
 * announced as what it is. A `<button>` does both for free. Non-interactive spans
 * styled to look clickable would fail both, and would also be unreachable by
 * keyboard at all.
 *
 * `type="button"` is explicit because this indicator is expected to sit inside a
 * `<form>`, where an unqualified button submits. That bug is silent and expensive:
 * a progress indicator that submits the signup early.
 */
export type OnboardingStepId = "organization" | "account";

export function OnboardingProgress({
  currentStep,
  completedStep,
  onNavigate,
}: {
  currentStep: OnboardingStepId;
  /** A step the person may return to, or `null` when they have not reached one yet. */
  completedStep: OnboardingStepId | null;
  onNavigate: (step: OnboardingStepId) => void;
}) {
  const steps: readonly { id: OnboardingStepId; label: string }[] = [
    { id: "organization", label: "Organization" },
    { id: "account", label: "Your account" },
  ];

  const order: Record<OnboardingStepId, number> = { organization: 0, account: 1 };
  const currentIndex = order[currentStep];

  return (
    <nav aria-label="Onboarding progress">
      <ol className="flex items-center gap-2">
        {steps.map((step, index) => {
          const isCurrent = step.id === currentStep;
          const isDone = order[step.id] < currentIndex || completedStep === step.id;
          const canNavigate = isDone && !isCurrent;

          const content = (
            <>
              <span
                aria-hidden="true"
                className={
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-meta " +
                  (isCurrent
                    ? "bg-navy text-paper"
                    : isDone
                      ? "bg-navy/10 text-navy"
                      : "bg-muted text-muted-foreground")
                }
              >
                {isDone && !isCurrent ? (
                  <Check className="size-4" strokeWidth={2.5} />
                ) : (
                  <span className={isCurrent ? "sr-only" : undefined}>{index + 1}</span>
                )}
              </span>
              <span
                className={
                  "text-small " +
                  (isCurrent ? "font-medium text-foreground" : "text-muted-foreground")
                }
              >
                {step.label}
              </span>
              {/*
                The state is spelled out in text rather than implied by the tick or the
                fill, so it survives a screen reader, a monochrome display and a
                colour-blind reader. Visually hidden, because the tick and the number
                already carry it to somebody who can see.
              */}
              <span className="sr-only">
                {isCurrent ? " (current step)" : isDone ? " (completed)" : ""}
              </span>
            </>
          );

          return (
            <li key={step.id} className="flex items-center gap-2">
              {index > 0 ? (
                <span
                  aria-hidden="true"
                  className="mx-1 h-px w-6 bg-border sm:w-10"
                />
              ) : null}

              {canNavigate ? (
                <button
                  type="button"
                  onClick={() => onNavigate(step.id)}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm hover:opacity-80"
                >
                  {content}
                </button>
              ) : (
                <span
                  className="inline-flex min-h-11 items-center gap-2"
                  aria-current={isCurrent ? "step" : undefined}
                >
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
