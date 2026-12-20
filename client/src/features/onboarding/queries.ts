import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * How far through setup a new organization is.
 *
 * ## Why this exists
 *
 * A tenant that has just been created contains exactly four rows in total: one
 * organization, one profile, one membership and two audit entries. Everything a person
 * would expect to see — branches, departments, people — is empty, and a dashboard of
 * empty states is indistinguishable from a broken product.
 *
 * So the dashboard needs to answer "what now?", and the honest way to answer it is by
 * asking the database what is actually there rather than by assuming a brand-new
 * organization always looks the same. The distinction matters: an organization created
 * a year ago with nothing in it and one created thirty seconds ago are in the same
 * state, and both deserve the same prompt. An organization with three branches and
 * no departments does not, and a checklist that ignored that would keep telling
 * somebody to add the branch they already added.
 *
 * ## Why counts and not booleans
 *
 * `head: true` with an exact count asks Postgres for the number of matching rows
 * without transferring them. Three round trips of a few bytes each, against three
 * index-backed count queries. The alternative — selecting rows and measuring the
 * array in JavaScript — transfers every row of the employee table to render a
 * checklist.
 *
 * ## Counts are not a security boundary
 *
 * These run through the *caller's own* session, so RLS decides what is counted. An
 * employee who reaches this code path counts only their own organization's rows,
 * which is the whole organization for them too — so the numbers are safe to render.
 * A future version that counted something tenant-private would still be correct,
 * because the policies would filter the rows before they were aggregated. That is the
 * advantage of counting through the caller's session instead of a privileged client.
 */
export type SetupProgress = {
  branches: number;
  departments: number;
  employees: number;
};

export type SetupStepId = "organization" | "branch" | "department" | "employees";

export type SetupStep = {
  id: SetupStepId;
  label: string;
  /** What the person is being asked to do, in one line. */
  description: string;
  complete: boolean;
  /**
   * Where to go, or `null` when the step is done.
   *
   * `null` for a complete step is deliberate: the link disappears once the work is
   * finished, so the checklist reads as progress rather than as a menu of things
   * already dealt with.
   */
  href: string | null;
};

/**
 * Read the setup state for one organization.
 *
 * `organizationId` **must** come from `requireAppContext()`. It is not validated
 * against the session here because it cannot be: this function has no session of its
 * own beyond the one the caller is using, and if the caller passed somebody else's id
 * the RLS policies would return zero rows for the tables being counted rather than
 * leaking the real ones. The count query is therefore a second line of defence, not
 * the first — the first is that the id never comes from a request.
 *
 * A failed count is reported as zero rather than thrown. The checklist is a
 * convenience; a dashboard that will not render because a count query failed is a
 * worse outcome than a checklist that says "0 branches" when the real answer is
 * unknown, and the error is logged so the difference is visible to an operator.
 */
export async function getSetupProgress(organizationId: string): Promise<SetupProgress> {
  const supabase = await createSupabaseServerClient();

  const [branches, departments, employees] = await Promise.all([
    countRows(supabase, "branches", organizationId),
    countRows(supabase, "departments", organizationId),
    countRows(supabase, "employees", organizationId),
  ]);

  return { branches, departments, employees };
}

/**
 * Count the active rows of one tenant-owned table.
 *
 * `is_active` is filtered where the table has it, so an archived branch does not
 * satisfy "add your first branch". That is the difference between a checklist that
 * reflects the organization's working structure and one that counts tombstones.
 *
 * The table name is a literal from a closed union rather than a parameter, so it
 * cannot be influenced by anything a request supplies — the only untrusted value in
 * this function is `organizationId`, which goes into `.eq()` as a bound value.
 */
async function countRows(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  table: "branches" | "departments" | "employees",
  organizationId: string,
): Promise<number> {
  // One branch per table rather than a shared query builder.
  //
  // `.from()` over a union of table names produces a union of query builders, and
  // each builder only accepts column names belonging to its own table — so
  // `.eq("is_active", …)` on a union that includes `employees` (which has no such
  // column) is a type error, correctly. Splitting the branches narrows the type at
  // each call, and it also states the `is_active` question once per table where a
  // reader can see which tables have the column and which do not.
  const query =
    table === "employees"
      ? supabase
          .from("employees")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
      : table === "branches"
        ? supabase
            .from("branches")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", organizationId)
            .eq("is_active", true)
        : supabase
            .from("departments")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", organizationId)
            .eq("is_active", true);

  const { count, error } = await query;

  if (error) {
    console.error(`[onboarding] could not count ${table}`, { code: error.code ?? "no code" });
    return 0;
  }

  return count ?? 0;
}
