import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PROTECTED_ROUTES } from "@/config/routes";

/**
 * Confirmation that the organization now exists.
 *
 * ## Why this is a screen and not a redirect
 *
 * Redirecting straight to the dashboard would be one line shorter and would also
 * throw away the only moment where the person can be told what was created and what
 * happens next. Creating a tenant is a bigger commitment than signing in, and
 * "you are in" does not tell somebody that an organization now exists under a name
 * and address they chose.
 *
 * It also cannot be a redirect in the strict sense. The Server Action that produces
 * this state has already written the session cookies, and the page is *not* in the
 * proxy's auth-path list — so rendering here is not going to be interrupted by a
 * redirect that would swallow the action's return value. That is deliberate; see the
 * note on `ONBOARDING_ROUTES` in `config/routes.ts`.
 *
 * ## The wording is derived from a fact, not chosen
 *
 * `verificationRequired` comes from the action rather than being hard-coded here.
 * The account is currently created confirmed, so the copy says the account works
 * now. If onboarding is ever switched to real email verification, this component
 * renders the "check your email" branch from the same data instead of needing new
 * copy written for it — and, more importantly, the screen cannot end up claiming an
 * account is ready when the server is still waiting for a verification click.
 */
export function OnboardingSuccess({
  created,
}: {
  created: {
    organizationName: string;
    organizationSlug: string;
    verificationRequired: boolean;
    email: string;
  };
}) {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      {/*
        `aria-hidden` on the icon and `sr-only` text beside it: the checkmark is
        decoration, and the status is the sentence. Announcing a glyph on its own
        tells a screen-reader user nothing.
      */}
      <CheckCircle2 aria-hidden="true" className="size-10 text-amber" strokeWidth={1.75} />
      <p className="sr-only">Success</p>

      <div className="flex flex-col gap-2">
        <h2 className="text-lead text-balance text-foreground">Your Muster organization is ready.</h2>
        <p className="text-body text-pretty text-muted-foreground">
          {created.organizationName} has been created and you are its administrator.
        </p>
      </div>

      {created.verificationRequired ? (
        <div className="w-full rounded-lg border border-border bg-tint-slate px-4 py-4 text-left">
          <h3 className="text-body text-foreground">Check your email</h3>
          <p className="mt-1 text-small text-muted-foreground">
            We sent a verification link to{" "}
            <span className="font-medium text-foreground">{created.email}</span>. Open it to
            activate your account, then sign in.
          </p>
        </div>
      ) : (
        <p className="text-small text-muted-foreground">
          You are signed in as the administrator of{" "}
          <span className="font-medium text-foreground">{created.email}</span>.
        </p>
      )}

      <Button asChild className="w-full text-body">
        <Link href={PROTECTED_ROUTES.dashboard}>Continue to Muster</Link>
      </Button>

      <p className="text-small text-muted-foreground">
        Next, add your branches and departments, then create your team.{" "}
        <Link
          href={PROTECTED_ROUTES.employees}
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          Go to employees
        </Link>
      </p>
    </div>
  );
}
