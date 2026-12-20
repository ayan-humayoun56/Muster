import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ONBOARDING_ROUTES } from "@/config/routes";
import { AuthShell, SIGN_IN_BENEFITS } from "@/features/auth/components/auth-shell";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Muster workspace.",
};

type LoginPageProps = {
  /**
   * Carries the path the visitor was originally heading for.
   *
   * Rendered as a hidden form field and re-validated by the action. It is never
   * used without that check — see `sanitizeRedirectTarget`.
   */
  searchParams: Promise<{ redirectTo?: string | string[] }>;
};

/**
 * Sign-in screen.
 *
 * The proxy has already established that nobody is signed in — an authenticated
 * visitor is redirected to the application before this renders. So there is no
 * redirect logic here, and adding any would be a second, weaker version of a check
 * that has already run.
 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;

  // A repeated query parameter arrives as an array. Only a single value is
  // meaningful, and an array would serialise into a comma-joined string that then
  // fails validation for no useful reason.
  const rawRedirect = params.redirectTo;
  const redirectTo = typeof rawRedirect === "string" ? rawRedirect : undefined;

  return (
    <AuthShell
      title="Sign in to Muster"
      description="Use the work email address your organization registered for you."
      note="If your organization has invited you, sign in with the address they registered. You will be asked to create a password the first time."
      benefits={SIGN_IN_BENEFITS}
    >
      <LoginForm redirectTo={redirectTo} />

      {/*
        The two doors into Muster, side by side.

        This is the requirement that this screen previously contradicted. It told a
        visitor that "your account is provided by your organization", which is true
        of an *invited* member and completely wrong of somebody standing at the front
        door holding a company name and wondering how to start. With self-service
        organization creation, both cases are real and both need a route out of this
        page, so the alternative is stated here rather than left to be discovered.

        A `<hr>` between the two sections rather than a heading: this is a secondary
        path, and giving it a heading would claim the same weight as the form above
        it. The separator is decorative, so it is `aria-hidden` and the two blocks
        simply read as consecutive content.
      */}
      <div aria-hidden="true" className="h-px bg-border" />

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-small text-muted-foreground">
          Don&apos;t have a Muster organization yet?
        </p>
        <Button asChild variant="outline" className="w-full text-body">
          <Link href={ONBOARDING_ROUTES.createOrganization}>Create your organization</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
