import { PROBLEM } from "../content/landing-copy";
import { Section, SectionHeading } from "./primitives";

/**
 * Problem band.
 *
 * The questions are set as a plain list rather than cards so the section
 * reads as one thought, and the resolution line lands as a full-width
 * statement instead of another box.
 */
export function ProblemSection() {
  return (
    <Section tone="raised" id="problem" aria-labelledby="problem-heading">
      <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-16">
        <div className="lg:w-5/12">
          <SectionHeading
            id="problem-heading"
            eyebrow={PROBLEM.eyebrow}
            headline={PROBLEM.headline}
            description={PROBLEM.description}
          />
        </div>

        <div className="lg:w-7/12">
          <ul className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
            {PROBLEM.questions.map((question) => (
              <li
                key={question}
                className="flex items-baseline gap-3.5 border-b border-border py-4 text-body text-foreground transition-colors duration-200 hover:border-navy/30"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 size-1.5 shrink-0 rounded-full bg-amber"
                />
                {question}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-3 rounded-lg border border-border bg-background p-7">
            <p className="text-section font-medium text-foreground">{PROBLEM.resolution}</p>
            <p className="text-small text-muted-foreground">{PROBLEM.resolutionDetail}</p>
          </div>
        </div>
      </div>
    </Section>
  );
}
