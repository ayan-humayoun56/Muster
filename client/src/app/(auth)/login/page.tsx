import type { Metadata } from "next";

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
      note={
        <>
          There is no self-service sign-up. Your account is created by an organization
          administrator, so if you were invited, use the address they registered.
        </>
      }
      benefits={SIGN_IN_BENEFITS}
    >
      <LoginForm redirectTo={redirectTo} />
    </AuthShell>
  );
}
