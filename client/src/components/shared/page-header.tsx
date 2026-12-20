import type { ReactNode } from "react";

/**
 * Page heading block.
 *
 * One place that decides the rhythm between a page's title, its description and
 * its actions, so a heading does not sit at a different margin on each screen.
 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-title text-foreground">{title}</h1>
        {description ? (
          <p className="max-w-2xl text-small text-muted-foreground">{description}</p>
        ) : null}
      </div>

      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}
