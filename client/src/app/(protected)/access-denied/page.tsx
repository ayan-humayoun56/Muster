import { Ban, Home, UserRoundX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { APP_ROUTES, PROTECTED_ROUTES } from "@/config/routes";

/**
 * Shown when a valid session does not carry the permission a route requires.
 *
 * ## Why a screen instead of a redirect
 *
 * Redirecting to the dashboard after a denied request is the common shortcut: the
 * user ends up somewhere valid, so nothing is visibly broken. But they pressed a
 * control that did nothing and learned nothing about why, and if they were following
 * a link someone sent them they will assume the link was wrong rather than their
 * access was.
 *
 * So the route is real, reachable, and explains itself. The requirement is still
 * enforced — this page only renders *after* `requirePermission` has already
 * refused; it does not grant anything.
 *
 * ## Why the required permission is named
 *
 * "You do not have access" is unactionable. Naming the capability lets someone tell
 * an administrator exactly what to grant, which turns a dead end into a support
 * question with an answer.
 */
export default async function AccessDeniedPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; required?: string | string[] }>;
}) {
  const params = await searchParams;

  const from = firstString(params.from);
  const required = firstString(params.required);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="You do not have access to this page"
        description="Your sign-in is valid. This screen is limited to a role your account does not hold."
      />

      <Card>
        <CardContent className="flex flex-col items-start gap-4 pt-6">
          <span
            className="flex size-11 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            aria-hidden="true"
          >
            <UserRoundX className="size-5" />
          </span>

          <div className="flex flex-col gap-3">
            {required ? (
              <p className="text-small text-muted-foreground">
                Required capability:{" "}
                <code className="rounded-sm bg-secondary px-1.5 py-0.5 text-meta text-foreground">
                  {required}
                </code>
              </p>
            ) : null}

            {from ? (
              <p className="text-small text-muted-foreground">
                Requested page:{" "}
                <code className="rounded-sm bg-secondary px-1.5 py-0.5 text-meta text-foreground">
                  {from}
                </code>
              </p>
            ) : null}

            <p className="text-small text-muted-foreground">
              If you need this for your work, ask an organization administrator to review
              your role. Permissions are held in the organization&apos;s membership, not in
              your browser, so this cannot be changed from the device you are on.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild className="min-h-11 gap-2">
              <a href={PROTECTED_ROUTES.dashboard}>
                <Home className="size-4" aria-hidden="true" />
                Go to the dashboard
              </a>
            </Button>

            <Button asChild variant="ghost" className="min-h-11 gap-2">
              <a href={APP_ROUTES.home}>Muster home</a>
            </Button>
          </div>

          {/*
            Stated rather than implied: this page is a boundary, not a loading
            failure, and the icon plus the heading are both non-colour cues so the
            state is legible without relying on the red or amber anywhere.
          */}
          <p className="flex items-center gap-2 text-meta text-muted-foreground">
            <Ban className="size-3.5" aria-hidden="true" />
            No data was loaded for this page.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function firstString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
