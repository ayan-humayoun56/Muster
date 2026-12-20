import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { AUTH_ROUTES } from "@/config/routes";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { ActivateAccountForm } from "@/features/auth/components/activate-account-form";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Activate your account",
  description: "Choose a password for your new Muster account.",
};

/**
 * Set a first password for an invited account.
 *
 * ## Why this is a Server Component when the recovery screen is a client one
 *
 * The recovery screen has to be a client component because the token arrives in a
 * URL fragment, and a fragment is never sent to the server — only the browser can
 * read it. An invitation link is different: `src/app/(auth)/activate-account/link`
 * exchanges the token on the server and lands the session in httpOnly cookies before
 * this renders, so the session is readable here and the token never reaches the
 * browser at all.
 *
 * That difference is the reason this page can verify the session before rendering a
 * form, and the reason a reader who arrives without a valid link is told so
 * immediately instead of after typing a password.
 *
 * ## The three states
 *
 * All three are decided from data this page already has: the outcome the link
 * endpoint recorded, and whether a session exists. None of them is read from a
 * parameter the reader could set by hand to reach a different screen — `state`
 * selects between three explanations of the same problem, and each is reachable
 * legitimately.
 */
export default async function ActivateAccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const state = one("state");
  const detail = one("detail");

  // The link endpoint reported a problem. It is specific about which one, because
  // the remedies differ: an unrecognised link is usually a misconfigured email
  // template, while a refused one has expired and needs a new link sent.
  if (state === "token") {
    return (
      <AuthShell
        title="This link cannot be used"
        description="The activation link did not arrive intact."
      >
        <ActivationNotice
          heading={detail === "invalid" ? "This link is not valid" : "No activation link found"}
          body={
            detail === "invalid"
              ? "Part of the link was altered in transit, or it came from a different system. Open it again from the email your organization sent."
              : "This page is only reached through the link in your invitation, which is what authorises setting a password. Open the link from that email."
          }
        />
      </AuthShell>
    );
  }

  if (state === "expired") {
    return (
      <AuthShell
        title="This link has expired"
        description="Activation links can only be used once, and expire after a limited time."
      >
        <ActivationNotice
          heading="Ask for a new link"
          body="Your account is still waiting. Ask whoever administers your organization to send a new invitation, then open the new link from that email."
        />
      </AuthShell>
    );
  }

  // No session means the link endpoint never ran — a bookmark, a shared URL, or a
  // hand-typed path. Not an error, so it is described rather than apologised for.
  const user = await getAuthenticatedUser();

  if (!user) {
    return (
      <AuthShell
        title="Activate your account"
        description="Your Muster account is provided by your organization."
      >
        <ActivationNotice
          heading="Open your invitation link"
          body="Muster accounts are created by your organization, not by you. If you have an invitation, open the link in that email to set a password."
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a password"
      description="Pick something you have not used here before."
    >
      <ActivateAccountForm email={user.email ?? null} />
    </AuthShell>
  );
}

/**
 * The explanation shown when there is nothing to fill in.
 *
 * `role="alert"` so a screen reader announces it on arrival: every path into this
 * component follows a link the reader just followed, and the page renders with a
 * heading but no form, which is otherwise silent.
 *
 * The sign-in link is inside the notice rather than the shell footer because the two
 * are one instruction: somebody who cannot activate a first password may already
 * have one, and those are different problems with different next steps.
 */
function ActivationNotice({ heading, body }: { heading: string; body: string }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-4 rounded-md border border-border bg-secondary/60 px-4 py-4"
    >
      <div>
        <p className="text-small font-medium text-foreground">{heading}</p>
        <p className="mt-1 text-small text-muted-foreground">{body}</p>
      </div>

      <Button asChild variant="outline" className="w-full">
        <Link href={AUTH_ROUTES.login}>Sign in instead</Link>
      </Button>
    </div>
  );
}
