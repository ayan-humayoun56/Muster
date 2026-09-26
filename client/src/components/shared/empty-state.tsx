import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The state a module shows before it has anything to display.
 *
 * ## Why this is a real component and not per-page markup
 *
 * Four module screens start out empty, and the specification requires every page
 * to define loading, empty, error and success states. Written inline four times
 * those four copies drift — different icon sizes, different wording, one of them
 * with a "Get started" button pointing at a route that does not exist yet.
 *
 * An empty state is also an honesty requirement. A screen that renders a chart
 * frame over no data implies there is a reporting gap. Saying "not implemented yet"
 * is both more useful and more truthful.
 */
export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  className,
}: {
  title: string;
  description: string;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-12 text-center",
        className,
      )}
    >
      <span
        className="flex size-11 items-center justify-center rounded-full bg-secondary text-muted-foreground"
        aria-hidden="true"
      >
        <Icon className="size-5" />
      </span>

      <div className="flex flex-col gap-1">
        <p className="text-small font-medium text-foreground">{title}</p>
        <p className="max-w-sm text-small text-muted-foreground">{description}</p>
      </div>

      {action}
    </div>
  );
}
