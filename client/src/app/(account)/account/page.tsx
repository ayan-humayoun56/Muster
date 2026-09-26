import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { UserRoundX } from "lucide-react";

import {
  AccountStateScreen,
  InactiveEmploymentScreen,
  PendingMembershipScreen,
  SuspendedOrganizationScreen,
} from "@/components/layout/account-state-screens";
import { AUTH_ROUTES, PROTECTED_ROUTES } from "@/config/routes";
import { hasPermission } from "@/features/authorization";
import { getAppContext } from "@/features/session";

export const metadata: Metadata = {
  title: "Account",
  description: "There is no workspace available for this account yet.",
};

/**
 * The account screen.
 *
 * ## What it decides
 *
 * `getAppContext` is the only source of truth about which state the account is in,
 * so this page asks once and renders the matching explanation. It does not accept a
 * state from the URL: a deep link to this page must not be able to talk the interface
 * into claiming an account is suspended when it is simply pending.
 *
 * ## The two redirections
 *
 * An unauthenticated visitor is sent to sign in — the screens below all describe a
 * session that exists, so showing one to someone with no session would be a lie. A
 * `ready` context is sent to the dashboard, which covers a bookmark or a stale link
 * from a period when the account was incomplete.
 *
 * Both leave, so neither can come back here.
 */
export default async function AccountPage() {
  const context = await getAppContext();

  if (context.status === "unauthenticated") {
    redirect(
      `${AUTH_ROUTES.login}?redirectTo=${encodeURIComponent(PROTECTED_ROUTES.dashboard)}`,
    );
  }

  if (context.status === "ready") {
    redirect(PROTECTED_ROUTES.dashboard);
  }

  if (context.status === "pending_membership") {
    return <PendingMembershipScreen context={context} />;
  }

  if (context.status === "organization_suspended") {
    return <SuspendedOrganizationScreen organizationName={context.organization.name} />;
  }

  if (context.status === "employment_inactive") {
    return (
      <InactiveEmploymentScreen
        organizationName={context.organization.name}
        status={context.employmentStatus}
      />
    );
  }

  // `no_employee` is not a dead end and is not treated as one.
  //
  // The user is an active member of an active organization who has no employee record
  // — an owner or administrator who is not on the payroll, or an HR record created
  // before the person ever signed in. The membership is what grants access in this
  // system, not the employee row, so the account works. What is missing is their own
  // workforce record, and that is only a problem for screens that are *about* that
  // record: attendance, tasks, goals, performance.
  //
  // Blocking the whole application instead would make it impossible to create the
  // missing record from the very screen meant to create it. So the way back in is
  // offered only when the account actually holds the capability, and the way in is
  // never implied.
  const canAdminister = hasPermission(context.permissions, "organization.manage");

  return (
    <AccountStateScreen
      icon={UserRoundX}
      title="Your employee record is not set up"
      description={`You are a member of ${context.organization.name}, but there is no employee record for you yet, so anything about your own attendance, tasks, goals and performance has nothing to show.`}
    >
      {canAdminister ? (
        <p className="text-small text-muted-foreground">
          You can create it from{" "}
          <Link
            href={PROTECTED_ROUTES.employees}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Employees
          </Link>
          , or ask whoever maintains the roster.
        </p>
      ) : (
        <p className="text-small text-muted-foreground">
          Ask your organization administrator to create it. They will need your name and
          the branch you work in.
        </p>
      )}
    </AccountStateScreen>
  );
}
