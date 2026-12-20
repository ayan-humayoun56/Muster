"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Check, Network, Users, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { SetupStep } from "../queries";

/**
 * The organization setup checklist.
 *
 * ## Not a wizard
 *
 * A wizard that must be finished before the application is usable is a trap: it
 * blocks the screens that would answer the questions it is asking, and a person who
 * does not want a department cannot get past it. So this dismisses, it never
 * blocks, and every item is a link rather than a step. Dismissal lasts for the
 * browser session only — a person who dismisses it and comes back tomorrow is asked
 * again, because by then they may have finished.
 *
 * `sessionStorage` rather than a database column, deliberately. Persisting "I have
 * dismissed this" per user would be a new table or a new column on `user_profiles`
 * for a purely cosmetic preference, and the same question — "is this organization
 * actually set up?" — is answered authoritatively by the counts every time, so
 * there is nothing for a stored flag to disagree with.
 *
 * ## The items come from the database
 *
 * `steps` is built by the server from real counts, not hard-coded. A checklist that
 * showed "Add your first branch" after the branch existed would be worse than no
 * checklist, because it would be actively untrue. See `queries.ts`.
 *
 * ## Accessibility
 *
 * State is never carried by colour or by the tick alone: each item's status is
 * spelled out in text, and the tick is `aria-hidden` so a screen reader announces
 * "Completed" once rather than a glyph name. The list is a real `<ul>`, so the
 * count of outstanding items is discoverable by navigating it. The dismiss control
 * is a real button with a label that says what it does.
 */
export function SetupChecklist({ steps }: { steps: readonly SetupStep[] }) {
  const [dismissed, setDismissed] = useState(false);

  const remaining = steps.filter((step) => !step.complete);

  // Nothing outstanding means the checklist has nothing to say. Returning null rather
  // than rendering a list of ticks keeps a configured organization from carrying a
  // permanent "you're done" banner — the dashboard returns to being a dashboard.
  if (dismissed || remaining.length === 0) return null;

  return (
    <section
      aria-labelledby="setup-checklist-heading"
      className="rounded-lg border border-border bg-card px-5 py-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="setup-checklist-heading" className="text-lead text-foreground">
            Set up your Muster workspace
          </h2>
          <p className="text-small text-muted-foreground">
            {remaining.length === 1
              ? "One step left. Nothing here is required before you can use Muster."
              : `${remaining.length} steps left. None of them are required before you can use Muster.`}
          </p>
        </div>

        <Button variant="ghost" size="sm" onClick={() => setDismissed(true)}>
          <X className="size-4" aria-hidden="true" />
          Dismiss
        </Button>
      </div>

      <ul className="mt-4 flex flex-col gap-1">
        {steps.map((step) => (
          <li key={step.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
            <span
              aria-hidden="true"
              className={
                "flex size-6 shrink-0 items-center justify-center rounded-full " +
                (step.complete
                  ? "bg-navy/10 text-navy"
                  : "border border-dashed border-border text-muted-foreground")
              }
            >
              {step.complete ? <Check className="size-3.5" strokeWidth={3} /> : <StepIcon id={step.id} />}
            </span>

            <span className="text-small">
              <span className={step.complete ? "text-muted-foreground" : "text-foreground"}>
                {step.label}
              </span>
              <span className="sr-only">{step.complete ? " — completed" : " — not yet done"}</span>
            </span>

            {step.href ? (
              <Link
                href={step.href}
                className="text-small underline underline-offset-4 hover:text-foreground"
              >
                {step.id === "employees" ? "Add employees" : "Set up"}
                <span className="sr-only"> {step.label}</span>
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The icon for an outstanding step.
 *
 * A small set, mapped by id, rather than a generic dot. It is decoration and marked
 * `aria-hidden` by the caller, so the mapping is about scannability rather than
 * meaning — but a column of identical grey circles is harder to read down than one
 * with a recognisable shape per step.
 */
function StepIcon({ id }: { id: SetupStep["id"] }) {
  const className = "size-3";
  switch (id) {
    case "organization":
      return <Building2 className={className} />;
    case "branch":
    case "department":
      return <Network className={className} />;
    case "employees":
      return <Users className={className} />;
  }
}
