import Link from "next/link";
import { Compass } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PROTECTED_ROUTES } from "@/config/routes";

/**
 * Not-found inside the authenticated area.
 *
 * Reached by a stale bookmark, a renamed route, or a link someone shared that has
 * since moved. It offers the dashboard rather than the marketing home page: the user
 * here is signed in, and sending them to a public landing page reads as being logged
 * out when they are not.
 */
export default function ProtectedNotFound() {
  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardContent className="flex flex-col items-start gap-4 pt-6">
          <span
            className="flex size-11 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            aria-hidden="true"
          >
            <Compass className="size-5" />
          </span>

          <div className="flex flex-col gap-1.5">
            <h1 className="text-lead text-foreground">This page does not exist</h1>
            <p className="max-w-prose text-small text-muted-foreground">
              The address may be mistyped, or the page may have been moved. Nothing has
              been lost — your account and your organization&apos;s data are unaffected.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild className="min-h-11">
              <Link href={PROTECTED_ROUTES.dashboard}>Go to the dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
