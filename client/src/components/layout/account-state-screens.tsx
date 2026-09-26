import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CircleAlert, LogOut, MailQuestion } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { siteConfig } from "@/config/site";
import { APP_ROUTES } from "@/config/routes";
import { logoutAction } from "@/features/auth/actions/login";
import type { EmployeeStatus, PendingMembershipContext } from "@/features/session";

/**
 * The frame for a signed-in user who has no workspace to work in.
 *
 * ## Why these are screens and not errors
 *
 * Being authenticated and being able to do anything are different facts. An
 * administrator who has signed in before their HR record was created is signed in
 * and can administer the organization. Someone invited but not yet accepted is
 * signed in and is waiting. Both are ordinary states of a real system, and both
 * would look like a crash if they were thrown as exceptions.
 *
 * Each screen offers the one action that can actually resolve the state: wait,
 * contact an administrator, or sign out. None of them offers navigation into an
 * application that is not there.
 */
export function AccountStateScreen({
  icon: Icon = CircleAlert,
  title,
  description,
  children,
  contactEmail,
}: {
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  title: string;
  description: string;
  children?: ReactNode;
  /** When set, shows who to ask. Never invented from tenant data. */
  contactEmail?: string | undefined;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-12">
      <div className="flex w-full max-w-md flex-col gap-8">
        <Link
          href={APP_ROUTES.home}
          className="flex w-fit items-center gap-3"
          aria-label={`${siteConfig.name} home`}
        >
          <Image
            src={siteConfig.branding.logo}
            alt={siteConfig.name}
            width={897}
            height={194}
            priority
            className="h-6 w-auto"
          />
        </Link>

        <Card>
          <CardContent className="flex flex-col items-start gap-4 pt-6">
            <span
              className="flex size-11 items-center justify-center rounded-full bg-secondary text-muted-foreground"
              aria-hidden="true"
            >
              <Icon className="size-5" />
            </span>

            <div className="flex flex-col gap-1.5">
              <h1 className="text-lead text-foreground">{title}</h1>
              <p className="text-small text-muted-foreground">{description}</p>
            </div>

            {children}
          </CardContent>
        </Card>

        {contactEmail ? (
          <p className="text-meta text-muted-foreground">
            If you think this is wrong, ask your organization administrator at{" "}
            <a
              href={`mailto:${contactEmail}`}
              className="underline underline-offset-4 hover:text-foreground"
            >
              {contactEmail}
            </a>
            .
          </p>
        ) : null}

        <form action={logoutAction} className="flex">
          <Button type="submit" variant="ghost" className="min-h-11 gap-2">
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </Button>
        </form>
      </div>
    </main>
  );
}

/**
 * No usable organization membership.
 *
 * ## The four reasons are collapsed into two
 *
 * `never`, `invited`, `suspended` and `removed` differ in what the user should do
 * next, and the specification requires the product to be honest about which. But
 * the difference between "your access was removed" and "you were never added" is not
 * something to broadcast to someone who may simply be mis-signed-in — confirming
 * the exact reason reveals an organization's personnel decisions to whoever holds
 * the account.
 *
 * So the screen distinguishes only what is safe: *waiting* (an invitation exists and
 * has not been accepted) versus *no access* (nothing here, or nothing active). The
 * specific reason stays server-side and appears in the audit trail, which is the
 * audience that legitimately needs it.
 */
export function PendingMembershipScreen({ context }: { context: PendingMembershipContext }) {
  const isInvitation = context.pendingReason === "invited";

  return (
    <AccountStateScreen
      icon={isInvitation ? MailQuestion : CircleAlert}
      title={
        isInvitation ? "Your invitation is not accepted yet" : "You do not have access yet"
      }
      description={
        isInvitation
          ? "An administrator has invited you to an organization. Accept the invitation from the email they sent, then sign in again."
          : "Your sign-in works, but no active organization membership is linked to this account. An administrator has to add you before there is anything to show."
      }
    >
      {/*
        A sign-out is the only useful action while waiting, because staying signed in
        cannot change the outcome — the invitation is accepted elsewhere. It is
        rendered by `AccountStateScreen` itself.
      */}
      {null}
    </AccountStateScreen>
  );
}

/**
 * The membership is active but the organization is not `ACTIVE`.
 *
 * Distinct from a missing membership because the user *is* entitled to the tenant —
 * the tenant is the thing that is paused. Saying "you do not have access" would be
 * wrong and would send an administrator looking for a permissions problem that does
 * not exist.
 */
export function SuspendedOrganizationScreen({
  organizationName,
}: {
  organizationName: string;
}) {
  return (
    <AccountStateScreen
      title="This organization is paused"
      description={`${organizationName} is currently suspended, so its data is not available. Access returns by itself when the organization is reactivated — there is nothing to request.`}
    />
  );
}

/**
 * The user's own employment has ended; their organization is fine.
 *
 * ## Why this is not the suspended-organization screen
 *
 * The two states are indistinguishable to a route guard and opposite in meaning. This
 * one is about the person: they left, or their job is paused. The other is about the
 * tenant: everyone in it has been locked out at once. Telling a former employee that
 * their organization is suspended is not a softer version of the truth — it is a false
 * claim about their employer, and it points them at an administrator to fix a problem
 * that does not exist.
 *
 * The record is kept rather than deleted, so their history stays reportable to the
 * organization; only their own access is withdrawn. That is why the screen offers
 * nothing to do: nothing here is waiting on the reader.
 */
export function InactiveEmploymentScreen({
  organizationName,
  status,
}: {
  organizationName: string;
  status: EmployeeStatus;
}) {
  // The three blocked statuses are genuinely different situations, so the copy
  // distinguishes them rather than collapsing into one vague notice. A suspended
  // employee expects to come back; a terminated one does not, and being told the
  // work is merely "on hold" would leave them waiting for something that will not
  // happen.
  const copy: Record<EmployeeStatus, { title: string; description: string }> = {
    TERMINATED: {
      title: "Your employment has ended",
      description: `Your employee record at ${organizationName} is marked as ended, so the employee workspace is closed. Your account still works for signing in, and your records stay with ${organizationName}. There is nothing here to request.`,
    },
    SUSPENDED: {
      title: "Your employment is on hold",
      description: `Your employee record at ${organizationName} is suspended, so the employee workspace is unavailable while it lasts. This is about your own record, not the organization. It comes back by itself once your record is reactivated.`,
    },
    INACTIVE: {
      title: "Your employee record is inactive",
      description: `Your employee record at ${organizationName} is inactive, so the employee workspace is unavailable. Your organization is not affected. Ask whoever maintains the roster if you think this is wrong.`,
    },
    // Unreachable: the resolver only produces this state for a status in
    // `BLOCKED_EMPLOYEE_STATUSES`. The fallback exists so that adding a status to
    // the enum cannot leave this screen rendering `undefined` and throwing.
    ACTIVE: {
      title: "Your employee record is not available",
      description: `Your employee record at ${organizationName} cannot be used at the moment. Ask whoever maintains the roster if you think this is wrong.`,
    },
    ON_LEAVE: {
      title: "Your employee record is not available",
      description: `Your employee record at ${organizationName} cannot be used at the moment. Ask whoever maintains the roster if you think this is wrong.`,
    },
  };

  const { title, description } = copy[status];

  return <AccountStateScreen title={title} description={description} />;
}
