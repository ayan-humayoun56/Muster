import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

/**
 * A module screen that has not been built yet.
 *
 * ## Why these pages exist now
 *
 * The navigation, the route guards and the shell are the deliverable in this
 * step, and each of them can only be demonstrated against routes that exist. A
 * navigation entry linking to a 404 would misrepresent what was built, so each
 * promised area gets a real route that states plainly what it will do.
 *
 * Nothing here invents data. There is no placeholder chart, no sample headcount,
 * no "up 12%" — a screen that shows fabricated metrics during a security
 * foundation is how fabricated metrics survive into production.
 *
 * ## The permission gate is on the page, not here
 *
 * `ModulePlaceholder` renders whatever it is given. The page that calls it runs
 * `requirePermission` first, so the guard is visible at the route and cannot be
 * forgotten by adding a new page.
 */
export function ModulePlaceholder({
  title,
  description,
  emptyTitle,
  emptyDescription,
  children,
}: {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-title text-foreground">{title}</h1>
        <p className="max-w-2xl text-small text-muted-foreground">{description}</p>
      </header>

      {children ?? (
        <Card>
          <CardHeader>
            <CardTitle>Overview</CardTitle>
            <CardDescription>
              Nothing to show yet. This screen will read live data from the database, so
              what appears here is always what you are actually permitted to see.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState title={emptyTitle} description={emptyDescription} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
