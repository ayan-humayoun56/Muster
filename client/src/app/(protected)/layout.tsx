import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { AUTH_ROUTES, PROTECTED_ROUTES, accountRouteForStatus } from "@/config/routes";
import { ROLE_LABELS } from "@/features/authorization";
import { getAppContext } from "@/features/session";
import type { AppContext } from "@/features/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * The authenticated frame.
 *
 * ## What is enforced here, and what is not
 *
 * The proxy has already established that a session exists — that is the cheap check
 * that keeps a signed-out visitor from rendering any of this. What the proxy cannot
 * know is *which organization* the session is looking at, or whether that
 * organization is usable, so both are resolved here through the user's own session
 * and therefore through RLS.
 *
 * ## Why every incomplete state redirects away
 *
 * Anything other than `ready` leaves the guarded area for its own account screen. The
 * alternative — returning the screen in place of `children` — would work for the
 * layout but break for the pages: `requireAppContext` has to send the same states
 * somewhere, and the only place it could send them from inside is the route doing the
 * redirecting. That is a loop. Redirecting *out* means the account screens are
 * reachable, unrenderable-by-nothing, and cannot be re-entered through a guard.
 *
 * ## No `service_role` in this file
 *
 * The context, the membership list and the notification count all go through the
 * user's session. A suspended or removed member fails the database's membership
 * predicate and simply does not appear. There is deliberately no service key here to
 * bypass that: the one thing an admin client would buy is the ability to render a
 * tenant to someone with no claim to it.
 */
export default async function ProtectedLayout({ children }: LayoutProps<"/">) {
  const context = await getAppContext();

  if (context.status === "unauthenticated") {
    // A layout must not assume a file outside the app tree has already run, so the
    // session is confirmed here as well. The intended destination is carried
    // through the sign-in detour rather than dropped.
    redirect(
      `${AUTH_ROUTES.login}?redirectTo=${encodeURIComponent(PROTECTED_ROUTES.dashboard)}`,
    );
  }

  if (context.status !== "ready") {
    redirect(accountRouteForStatus(context.status));
  }

  return (
    <AppShell
      context={context}
      roleLabel={ROLE_LABELS[context.role] ?? "Member"}
      unreadCount={await countUnreadNotifications(context)}
    >
      {children}
    </AppShell>
  );
}

/**
 * Unread notifications for the signed-in user.
 *
 * Scoped to `recipient_user_id`, which is exactly what `notifications_select_own`
 * already enforces — adding an organization filter as well would be a second,
 * weaker copy of a rule that exists, and the weaker copy is the one that gets read as
 * the definition. `head: true` asks for the count only, so the payload stays a few
 * kilobytes regardless of how many notifications there are.
 *
 * Failure is non-fatal by design. A badge is not worth a failed page render, and the
 * notification list is its own screen that will show the same error where the user
 * is actually looking.
 */
async function countUnreadNotifications(context: AppContext): Promise<number> {
  if (context.status === "unauthenticated") return 0;

  try {
    const supabase = await createSupabaseServerClient();

    const { count, error } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_user_id", context.user.id)
      .neq("status", "READ");

    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

export const metadata: Metadata = {
  title: {
    default: "Muster",
    template: "%s · Muster",
  },
  robots: { index: false, follow: false },
};
