import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Globe2, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AuthShell } from "@/features/auth";
import { AUTH_ROUTES, ONBOARDING_ROUTES, PROTECTED_ROUTES } from "@/config/routes";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { CreateOrganizationForm } from "@/features/onboarding/components/create-organization-form";

/**
 * Public self-service organization creation.
 *
 * ## The first route a new customer reaches
 *
 * The specification's central complaint about the previous state was that a first
 * user had no way in: accounts were created by an administrator, so the first
 * administrator had to already exist. This page is the answer, and it is public —
 * no session, no platform administrator, no seed tenant.
 *
 * ## Why the page checks for a session instead of the proxy redirecting
 *
 * `ONBOARDING_ROUTES` is deliberately not in the proxy's auth-path list, because the
 * proxy runs on the Server Action POST that *completes* signup — by which point a
 * session exists, and a redirect there would swallow the action's result so the
 * success screen would never render. The proxy's "signed-in visitors get bounced"
 * rule is therefore unavailable here, and this page does the equivalent itself: a
 * signed-in visitor gets a short notice and a link into the workspace rather than a
 * form. That is a better answer than a redirect anyway, since somebody who opens
 * this page while signed in is usually looking for a way to create a second
 * organization, and being silently moved elsewhere does not help.
 *
 * ## The timezone list
 *
 * `Intl.supportedValuesOf` rather than a hand-maintained array, and the difference
 * matters. A hardcoded list of IANA zones goes stale, silently omits zones people
 * live in, and is a few hundred lines of maintenance for no benefit — the runtime
 * already knows the answer, from the same CLDR database that GoTrue and Postgres
 * time-zone names come from.
 *
 * It is resolved here, on the server, and passed to the client component rather than
 * called inside it. Two runtimes can have different ICU data, so a list built in the
 * browser and a list built during the render can disagree — a hydration mismatch
 * that shows up as a select whose options change after load.
 */
export const metadata: Metadata = {
  title: "Create your organization",
  description:
    "Set up your Muster organization and become its administrator. No existing account required.",
  // Indexed, unlike the auth screens. This is the product's front door: a page that
  // cannot be found cannot be a landing page for a new customer.
  robots: { index: true, follow: true },
};

export default async function CreateOrganizationPage() {
  const user = await getAuthenticatedUser();

  if (user) {
    return <AlreadySignedIn email={user.email} />;
  }

  const timezones = supportedTimezones();

  return (
    <AuthShell
      title="Create your Muster organization"
      description="Set up your workspace and become the organization administrator."
      benefits={ONBOARDING_BENEFITS}
      footer={
        <>
          Already have a Muster organization?{" "}
          <Link href={AUTH_ROUTES.login} className="underline-offset-4 hover:text-foreground hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <CreateOrganizationForm timezones={timezones} />
    </AuthShell>
  );
}

/**
 * The assurances on the brand band.
 *
 * Each one is a claim the implementation can actually keep, which is the standard
 * the sign-in screen's equivalents are held to. Nothing here promises a feature
 * that does not exist: there is no "free forever" and no "set up in two minutes",
 * because the second is a claim about the customer's own data entry rather than
 * something the product controls.
 */
const ONBOARDING_BENEFITS = [
  {
    icon: Building2,
    text: "You become the administrator. Nobody has to create an account for you first.",
  },
  {
    icon: Globe2,
    text: "Attendance is interpreted in the timezone you choose, not the server's.",
  },
  {
    icon: Users,
    text: "Invite your team when you are ready. They activate their own accounts.",
  },
] as const;

/**
 * IANA timezone names the runtime knows about.
 *
 * `Intl.supportedValuesOf` is available in modern browsers and in Node 20, which is
 * this project's floor. The `try` is not paranoia about exotic runtimes: the
 * property is a recent addition to `Intl` and a build running against a trimmed ICU
 * would return `undefined` rather than throw, so the fallback is a short, valid,
 * still-useful list rather than an exception that would take the page down.
 *
 * A short fallback is a real limitation and is noted in the report: a deployment
 * with incomplete ICU data would offer only these zones, and the field is validated
 * against the database's own pattern, so anything typed outside the list that is a
 * well-formed IANA name is still accepted by the form and stored correctly.
 *
 * `Etc/UTC` rather than the bare `UTC` people usually look for, and the difference
 * is not cosmetic. The accepted pattern requires a region segment, so a bare `UTC` is
 * rejected by the form's own validation and by the database constraint — offering it
 * would produce a select option that cannot be selected successfully, and an error
 * naming a rule the person cannot see. `Intl.supportedValuesOf` does not return a
 * bare `UTC` either, so the option would have appeared only in the fallback and only
 * in the case where the runtime's data is already known to be incomplete.
 */
export function supportedTimezones(): readonly string[] {
  try {
    const supported = Intl.supportedValuesOf("timeZone");
    if (supported.length > 0) return supported;
  } catch {
    // Falls through to the static list below.
  }

  return FALLBACK_TIMEZONES;
}

/**
 * The zones offered when the runtime cannot enumerate them.
 *
 * Exported rather than inlined so it can be asserted against the validation schema
 * directly. `supportedTimezones()` only returns this on a runtime with incomplete ICU
 * data, which is precisely the environment where nobody is looking — a test that
 * called `supportedTimezones()` would exercise the 418-entry real list and never
 * reach this one, and would have passed with a bare `UTC` in it.
 */
export const FALLBACK_TIMEZONES = [
  "Africa/Lagos",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Australia/Sydney",
  "Etc/UTC",
  "Europe/Berlin",
  "Europe/London",
] as const;

/**
 * A visitor who is already signed in.
 *
 * Not a redirect, and not an error. The route is public and there is nothing wrong
 * with somebody wanting to look at it, so it explains the situation and offers the
 * two things that are actually useful: the workspace they are already in, and the
 * front door if they were looking for something else.
 */
function AlreadySignedIn({ email }: { email: string | undefined }) {
  return (
    <AuthShell
      title="You are already signed in"
      description="You are signed in, so there is nothing to create here."
      note={email ? `Signed in as ${email}.` : undefined}
      footer={
        <>
          Looking for something else?{" "}
          <Link
            href={ONBOARDING_ROUTES.createOrganization}
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            Organization setup
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-small text-muted-foreground">
          Creating a second organization from a signed-in session is not supported. If you need a
          separate organization, sign out first and create it from a new session.
        </p>
        <Button asChild className="w-full text-body">
          <Link href={PROTECTED_ROUTES.dashboard}>Go to your workspace</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
