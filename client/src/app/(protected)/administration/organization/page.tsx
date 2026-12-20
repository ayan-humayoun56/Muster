import type { Metadata } from "next";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { requirePermission } from "@/features/session";

export const metadata: Metadata = {
  title: "Organization",
};

/**
 * Organization.
 *
 * ## Why the guard is here and not in the navigation
 *
 * The navigation decides whether a link is *offered*; this decides whether the page
 * may be *entered*. A user who edits the payload in devtools, follows a link someone
 * sent them, or guesses a URL reaches this check — which runs on the server with the
 * request's real session, so the database policies apply to whatever the module then
 * reads.
 *
 * The guard runs before any data is requested, so a denied page never issues the
 * query it would have needed. The user is sent to `/access-denied`, which names the
 * capability that was missing.
 *
 * ## Why the body is a placeholder
 *
 * This step delivered authentication, the permission model and the frame. The screen
 * states that rather than rendering sample rows, because a populated table built from
 * invented data is indistinguishable from a real one and would be read as a
 * measurement.
 */
export default async function Page() {
  await requirePermission("organization.manage");

  return (
    <ModulePlaceholder
      title="Organization"
      description="Your organization's identity, branches, departments and member roles."
      emptyTitle="No organization details"
      emptyDescription="Organization details, branches and member roles appear here."
    />
  );
}
