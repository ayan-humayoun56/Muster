import { WORKFLOW } from "../content/landing-copy";
import { Section, SectionHeading } from "./primitives";

/**
 * Four-step workflow.
 *
 * Rendered as an ordered list so the sequence is conveyed structurally, not
 * only by the numbers. Desktop uses a horizontal rail; mobile stacks.
 */
export function WorkflowSection() {
  return (
    <Section id="how-it-works" aria-labelledby="workflow-heading" padding="spacious">
      <SectionHeading
        id="workflow-heading"
        eyebrow={WORKFLOW.eyebrow}
        headline={WORKFLOW.headline}
        align="center"
        className="mx-auto"
      />

      <ol className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4 lg:gap-6">
        {WORKFLOW.steps.map((step, index) => (
          <li key={step.title} className="relative flex flex-col gap-3">
            {/* Rail segment, decorative. The ordered list carries the meaning. */}
            <div aria-hidden="true" className="flex items-center gap-3 lg:flex-col lg:items-start">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-meta tabular-nums text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span
                className={[
                  "hidden h-px flex-1 bg-border lg:block",
                  index === WORKFLOW.steps.length - 1 ? "lg:hidden" : "",
                ].join(" ")}
              />
            </div>

            <h3 className="text-section font-medium text-foreground">{step.title}</h3>
            <p className="text-small text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
