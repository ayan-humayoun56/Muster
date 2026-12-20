import type { Metadata } from "next";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { requireAppContext } from "@/features/session";

export const metadata: Metadata = {
  title: "My profile",
};

/**
 * My profile.
 *
 * ## Why this page does not require an employee record
 *
 * It is about the `user_profiles` row a person maintains about themselves, which
 * exists for every auth user and is explicitly *not* the workforce record — the
 * copy on the screen says so. An organization administrator who is not on the
 * payroll has no employee row and still has a profile, so requiring one here would
 * hide the one page that lets them set their own name from the people who most need
 * it. Pages that read `employees` use `requireEmployee` instead.
 *
 * ## Why the guard is here and not in the navigation
 *
 * The navigation decides whether a link is *offered*; this decides whether the page
 * may be *entered*. A user who edits the payload in devtools, follows a link someone
 * sent them, or guesses a URL reaches this check — which runs on the server with the
 * request's real session, so the database policies apply to whatever the module then
 * reads.
 *
 * ## Why the body is a placeholder
 *
 * This step delivered authentication, the permission model and the frame. The screen
 * states that rather than rendering sample rows, because a populated table built from
 * invented data is indistinguishable from a real one and would be read as a
 * measurement.
 */
export default async function Page() {
  await requireAppContext();

  return (
    <ModulePlaceholder
      title="My profile"
      description="Your name and contact details — separate from your employee record, which your organization owns."
      emptyTitle="No profile details"
      emptyDescription="The details you maintain about yourself appear here. Your employee record is edited by your organization, not from this screen."
    />
  );
}
