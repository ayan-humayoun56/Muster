import type { Metadata } from "next";
import { CalendarCheck2, ClipboardList, Target } from "lucide-react";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { PROTECTED_ROUTES } from "@/config/routes";
import { hasPermission } from "@/features/authorization";
import type { Permission } from "@/features/authorization";
import { SetupChecklist } from "@/features/onboarding/components/setup-checklist";
import { getSetupProgress, type SetupStep } from "@/features/onboarding/queries";
import { requireAppContext } from "@/features/session";
import type { Employee } from "@/features/session";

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
  // `requireAppContext`, not `requireEmployee`. This is the landing page for
  // everyone, including the first organization administrator — who has no employee
  // record by design and would be redirected off their own dashboard by a stricter
  // guard. The greeting already tolerates a missing record: `firstName` falls
  // through the profile and the email address.
  const context = await requireAppContext();
  const { profile, organization, role, permissions } = context;
  const employee = "employee" in context ? context.employee : null;

  // Real counts, not a brand-new-organization guess. A tenant that has been running
  // for a year with nothing in it and one created thirty seconds ago are in the same
  // state and deserve the same prompt; one with three branches and no departments
  // does not, and a checklist that kept asking about the branch would be untrue.
  const progress = await getSetupProgress(organization.id);
  const setupSteps = buildSetupSteps(progress);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Welcome back, ${firstName(profile?.full_name, employee?.display_name)}`}
        description={`Signed in to ${organization.name}. Everything below is scoped to this organization by the database, not by this page.`}
      />

      <SetupChecklist steps={setupSteps} />

      {!employee ? (
        /*
         * Say why the personal cards are inert rather than leaving four links that
         * do nothing. This is the account-without-a-record case, and an
         * administrator arriving here for the first time has no way to know that
         * "My attendance" will redirect them straight back.
         */
        <p className="text-small text-muted-foreground">
          There is no employee record for you in {organization.name} yet, so the
          personal screens below have nothing to show. The rest of the application
          works normally.
        </p>
      ) : null}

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
          blockedReason={blockedReason(permissions, "attendance.view_self", employee)}
        />

        <SummaryCard
          icon={ClipboardList}
          title="My tasks"
          description="Work assigned to you, with anything overdue or waiting on you."
          href={PROTECTED_ROUTES.myTasks}
          blockedReason={blockedReason(permissions, "tasks.view_self", employee)}
        />

        <SummaryCard
          icon={Target}
          title="My goals"
          description="Objectives you are accountable for and how they are tracking."
          href={PROTECTED_ROUTES.myGoals}
          blockedReason={blockedReason(permissions, "performance.view_self", employee)}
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

/**
 * The checklist items, derived from what the organization actually contains.
 *
 * The organization step is always complete: the person is looking at it, so it
 * demonstrably exists. That is not a hard-coded tick — it is the one item whose
 * completion is proven by the fact that this page rendered, which is the only
 * completion here that needs no query.
 *
 * Branch, department and employee items are each conditional on their own count, so
 * an organization with departments but no branches sees exactly one outstanding
 * item rather than a generic list.
 *
 * Branches are the awkward one: `PROTECTED_ROUTES.branches` is declared but has no
 * page, so the item is offered without a link rather than with a link to a 404. The
 * alternative — omitting the step — would hide the fact that branches exist, and the
 * spec asks for a step per piece of setup.
 */
function buildSetupSteps(progress: {
  branches: number;
  departments: number;
  employees: number;
}): SetupStep[] {
  return [
    {
      id: "organization",
      label: "Organization created",
      description: "Your workspace exists and you are its administrator.",
      complete: true,
      href: null,
    },
    {
      id: "branch",
      label: "Add your first branch",
      description: "A location your team works from.",
      complete: progress.branches > 0,
      // No page exists yet, so no link. A link to an unbuilt route is a 404 the
      // product advertises, which is worse than a step without a button.
      href: null,
    },
    {
      id: "department",
      label: "Create departments",
      description: "Group your team by function.",
      complete: progress.departments > 0,
      href: PROTECTED_ROUTES.departments,
    },
    {
      id: "employees",
      label: "Add employees",
      description: "Create records, then invite the people to activate their accounts.",
      complete: progress.employees > 0,
      href: PROTECTED_ROUTES.employees,
    },
  ];
}

/**
 * Why a personal card is unavailable, or `null` when it opens.
 *
 * Two distinct reasons, kept apart because the remedies differ and conflating them
 * sends the reader to the wrong place. A missing employee record is fixed by
 * creating the record; a missing permission is not something the person can change
 * for themselves at all.
 *
 * The employee-record check comes first. An organization administrator holds every
 * `*_view_self` permission, so without it they would be told their role is the
 * problem when the real answer is that there is no record to read — and the fix
 * (create the record) is one they themselves are able to perform.
 */
function blockedReason(
  permissions: ReadonlySet<Permission>,
  permission: Permission,
  employee: Employee | null,
): string | null {
  if (!employee) return "No employee record for you in this organization yet.";
  if (!hasPermission(permissions, permission)) return "Not available to your role.";
  return null;
}

function SummaryCard({
  icon: Icon,
  title,
  description,
  href,
  blockedReason: reason,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  title: string;
  description: string;
  href: string;
  blockedReason: string | null;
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
      {reason ? (
        <CardContent>
          {/* Naming the block is more useful than omitting it: the user learns the
              module exists and why it is closed to them, which is the question they
              were about to ask. */}
          <p className="text-meta text-muted-foreground">{reason}</p>
        </CardContent>
      ) : (
        <CardContent>
          <Link
            href={href}
            className="inline-flex min-h-11 items-center text-small font-medium underline underline-offset-4 hover:text-foreground"
          >
            Open {title.toLowerCase()}
          </Link>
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
