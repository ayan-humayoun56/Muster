"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PROTECTED_ROUTES } from "@/config/routes";

/**
 * The error boundary for the authenticated area.
 *
 * ## Why this must be a client component
 *
 * A route's `error.tsx` wraps the segment in an error boundary, which is a client
 * concept — the server cannot catch a render error and hand it to a server component.
 * `error.digest` is the only handle the server gives us, and it is deliberately
 * opaque: it identifies the render, and it must never be shown to a user or it
 * becomes a way to correlate their requests with server logs.
 *
 * ## What the user is told
 *
 * That something failed, and that they can try again. Not what failed. A raw
 * database or provider error here would leak table names, policy names and query
 * shapes to anyone who can provoke an error, which is the entire reason the
 * architecture classifies errors rather than forwarding them. The technical detail
 * stays in the server log, where the digest points at it.
 *
 * ## The retry button
 *
 * `reset` re-renders the segment without a full page load. Used for the transient
 * cases — a dropped connection, a query that timed out — which is most of them. The
 * link to the dashboard is the escape hatch when retrying keeps failing, because
 * staying on a broken screen with no way out is the worst outcome here.
 */
export default function ProtectedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Server-side this is a no-op in production; the framework records the digest
    // in the server log, which is the only place the detail should live.
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardContent className="flex flex-col items-start gap-4 pt-6">
          <span
            className="flex size-11 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            aria-hidden="true"
          >
            <TriangleAlert className="size-5" />
          </span>

          <div className="flex flex-col gap-1.5">
            <h1 className="text-lead text-foreground">This screen could not be loaded</h1>
            <p className="max-w-prose text-small text-muted-foreground">
              Something went wrong on our side rather than with what you did. Trying again
              usually works. If it does not, the details have been recorded and someone
              can look them up.
            </p>
          </div>

          {/*
            `role="alert"` because this replaces content the user was waiting for.
            A polite announcement would be queued behind whatever the page was still
            saying, and the user could be left looking at an empty screen that never
            explains itself.
          */}
          <div role="alert" className="flex flex-wrap gap-2">
            <Button onClick={reset} className="min-h-11 gap-2">
              <RotateCcw className="size-4" aria-hidden="true" />
              Try again
            </Button>

            <Button asChild variant="ghost" className="min-h-11">
              <Link href={PROTECTED_ROUTES.dashboard}>Go to the dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
