"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { sanitizeRedirectTarget } from "@/config/redirect";
import { PROTECTED_ROUTES } from "@/config/routes";
import {
  clearOrganizationCookie,
  getAppContext,
  setOrganizationCookie,
} from "@/features/session";

const inputSchema = z.object({
  organizationId: z.uuid("Choose an organization from the list."),
  redirectTo: z.string().max(512).optional(),
});

/**
 * Switch the active organization.
 *
 * ## Why the membership is re-read instead of trusted
 *
 * The list the switcher renders came from the database, but a request to this
 * action is hostile input regardless of where the link was clicked. So the
 * identifier is re-verified: `getAppContext` resolves the memberships the *current
 * session* is entitled to, and the requested id must be one of them.
 *
 * Without that check a user could write any organization id into the cookie and be
 * handed a context they have no part in. Nothing downstream would object — the
 * cookie would name a real organization, the shell would display its name, and the
 * queries would be scoped to it. The database would still refuse the rows, but the
 * interface would be confidently showing a tenant the user cannot access. The
 * check belongs here, where the value is accepted.
 *
 * It is an ordinary read through the user's own session. No admin client, no RLS
 * bypass: the same RLS that protects the rows is what produces this list.
 *
 * ## Why the redirect is sanitised
 *
 * The switcher submits the path it is currently on, so `redirectTo` is expected to be
 * a same-origin application path. It is still form data, and a `startsWith("/")`
 * check is not enough to make one: `//evil.example` also starts with a slash, and
 * browsers resolve it as a protocol-relative absolute URL. That would let an attacker
 * send a user through a real, working organization switch and out to a page of their
 * choosing — the most credible possible phishing link, because the user just performed
 * a legitimate action first. `sanitizeRedirectTarget` rejects that shape, along with
 * backslashes and any path this application does not actually have.
 */
export async function switchOrganizationAction(formData: FormData): Promise<void> {
  const parsed = inputSchema.safeParse({
    organizationId: formData.get("organizationId"),
    redirectTo: formData.get("redirectTo") ?? undefined,
  });

  // A bad id means the client sent something unexpected. Doing nothing is the safe
  // response: the user keeps the organization they are already in, rather than
  // being dropped somewhere they did not ask for.
  if (!parsed.success) return;

  const { organizationId, redirectTo } = parsed.data;

  const context = await getAppContext();
  if (context.status === "unauthenticated") {
    // The session was revoked between the page render and the click. Send them to
    // the dashboard, where the proxy turns this into a sign-in redirect with the
    // intended path attached.
    redirect(PROTECTED_ROUTES.dashboard);
  }

  const isMember = context.memberships.some(
    (entry) => entry.organization.id === organizationId,
  );
  if (!isMember) return;

  await setOrganizationCookie(organizationId);

  // The shell and every page beneath it read the organization from the context, so
  // the layout's cache has to be dropped. `revalidatePath` on the layout rather than
  // on the current URL alone: a page navigated to directly has its own cache entry.
  revalidatePath(PROTECTED_ROUTES.dashboard, "layout");

  redirect(sanitizeRedirectTarget(redirectTo));
}

/**
 * Forget the chosen organization.
 *
 * Separate from switching because it is the honest response to a membership that
 * has been revoked elsewhere: the user may still hold a valid session, and on the
 * next load the context resolver picks the single remaining membership, or lands
 * on the no-membership screen if there is none.
 */
export async function clearOrganizationAction(): Promise<void> {
  await clearOrganizationCookie();
  revalidatePath(PROTECTED_ROUTES.dashboard, "layout");
}
