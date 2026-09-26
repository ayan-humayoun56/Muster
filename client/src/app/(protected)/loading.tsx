import { Skeleton } from "@/components/ui/skeleton";

/**
 * The loading state for the authenticated area.
 *
 * ## Why it is a skeleton and not a spinner
 *
 * A spinner says "wait", with no indication of what is coming, so the page's
 * structure is learned only after it has already been read. A skeleton of the
 * expected shape says the same thing and shows the layout arriving — fewer
 * reflows, and the user can start reading the heading before the data lands.
 *
 * ## It mirrors the real page deliberately
 *
 * The heights and the count match the dashboard's three-card row, so nothing jumps
 * when the content replaces it. A skeleton whose shape does not match the result
 * causes a visible reflow at exactly the moment the user starts reading.
 *
 * `aria-busy` and the hidden status line give assistive technology the same
 * information a sighted user gets from the animation — without them the only
 * signal is visual, and a screen-reader user is told nothing is happening.
 */
export default function ProtectedLoading() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="flex flex-col gap-4 rounded-lg border border-border p-6"
          >
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
            <Skeleton className="h-11 w-32" />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-border p-6">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-full max-w-3xl" />
        <Skeleton className="h-3 w-2/3" />
      </div>

      {/*
        Announced once, politely. The animation is hidden from assistive technology
        and this carries the meaning instead: without it the page is silent and
        indistinguishable from a failed render.
      */}
      <span role="status" className="sr-only">
        Loading your workspace.
      </span>
    </div>
  );
}
