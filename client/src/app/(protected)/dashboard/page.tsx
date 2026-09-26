import type { Metadata } from "next";
import { CalendarCheck2, ClipboardList, Target } from "lucide-react";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { PROTECTED_ROUTES } from "@/config/routes";
import { hasPermission } from "@/features/authorization";
import { requireAppContext } from "@/features/session";

export const metadata: Metadata = {
  title: "Dashboard",
};

/**
 * The landing screen after signing in, for every role.
 *
 * ## Why one dashboard rather than a per-role redirect
 *
 * Routing each role to a different home page was the first design here, and it was
 * wrong for a structural reason: `EMPLOYEE` has no other home, so the mapping has to
 * send it back to the dashboard — which is a redirect loop. Rather than special-case
 * the loop away, the dashboard stays the single landing page and the *cards* are what
 * varies by capability.
 *
 * That is also the better product. A role is a set of capabilities, and a capability
 * can change without the role name changing. Filtering by `hasPermission` means a
 * newly granted permission appears on this screen the day it is granted, with no
 * routing table to update in step.
 *
 * ## What it deliberately does not show
 *
 * Attendance rate, headcount, task completion and goals-at-risk are all available
 * and all absent, because each needs a definition the tenant has not written yet — a
 * grace period, a review cycle, a KPI. Hard-coding one of those numbers into a
 * security-foundation step is exactly the "critical business rule living only in the
 * UI" the architecture forbids. Each card arrives with the feature module that owns
 * its query.
 */
export default async function DashboardPage() {
  // `requireAppContext`, not `requireUser`: this page needs an employee record to
  // greet the user by name, and a `no_employee` context has none. The guard sends it
  // to the account screen that explains that — which is a *different* route, so the
  // redirect terminates. Re-checking the status here and redirecting to this same
  // path instead would loop.
  const { profile, employee, organization, role, permissions } =
    await requireAppContext();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Welcome back, ${firstName(profile?.full_name, employee?.display_name)}`}
        description={`Signed in to ${organization.name}. Everything below is scoped to this organization by the database, not by this page.`}
      />

      {/*
        Three cards, not a metric grid.

        Attendance rate, task completion and goals-at-risk are all available and all
        deliberately absent, because each needs a definition the tenant has not
        written yet — a grace period, a review cycle, a KPI. Hard-coding one of those
        numbers into a security-foundation step is exactly the "critical business rule
        living only in the UI" the architecture forbids. The first version of these
        cards arrives with the feature module that owns its query.
      */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          icon={CalendarCheck2}
          title="My attendance"
          description="Clock-in records, leave balances and corrections for the current period."
          href={PROTECTED_ROUTES.myAttendance}
          canOpen={hasPermission(permissions, "attendance.view_self")}
        />

        <SummaryCard
          icon={ClipboardList}
          title="My tasks"
          description="Work assigned to you, with anything overdue or waiting on you."
          href={PROTECTED_ROUTES.myTasks}
          canOpen={hasPermission(permissions, "tasks.view_self")}
        />

        <SummaryCard
          icon={Target}
          title="My goals"
          description="Objectives you are accountable for and how they are tracking."
          href={PROTECTED_ROUTES.myGoals}
          canOpen={hasPermission(permissions, "performance.view_self")}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>What this screen will do</CardTitle>
          <CardDescription>
            Signed in as {role.replaceAll("_", " ").toLowerCase()} in {organization.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-small text-muted-foreground">
          <p>
            This step delivered authentication, the permission model and the application
            frame. Attendance, tasks, performance and workforce records are the next
            modules, and each will read from the database through this account&apos;s
            session.
          </p>
          <p>
            Nothing on this screen is a sample. A dashboard that showed a headcount or an
            attendance rate before the query behind it existed would be a guess rendered
            as a measurement.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  title,
  description,
  href,
  canOpen,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  title: string;
  description: string;
  href: string;
  canOpen: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {canOpen ? (
        <CardContent>
          <Link
            href={href}
            className="inline-flex min-h-11 items-center text-small font-medium underline underline-offset-4 hover:text-foreground"
          >
            Open {title.toLowerCase()}
          </Link>
        </CardContent>
      ) : (
        <CardContent>
          {/* Naming the block is more useful than omitting it: the user learns the
              module exists and that their role does not include it, which is the
              question they were about to ask. */}
          <p className="text-meta text-muted-foreground">
            Not available to your role.
          </p>
        </CardContent>
      )}
    </Card>
  );
}

/**
 * The first name used in the greeting.
 *
 * Narrowed from `resolveDisplayName`'s full ordering, which is kept for the account
 * menu where a full name is what belongs. The email local part is deliberately *not*
 * the fallback here: "Welcome back, a.muhammad" is worse than a neutral greeting, and
 * an email prefix is often a login id rather than a name at all.
 */
function firstName(
  profileName: string | null | undefined,
  employeeName: string | null | undefined,
): string {
  const source = profileName?.trim() || employeeName?.trim();
  if (!source) return "there";

  return source.split(/\s+/)[0] ?? source;
}
