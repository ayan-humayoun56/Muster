import type { EnumValue } from "@/types/database";

/**
 * Application roles.
 *
 * Exactly the `membership_role` enum in the database. Reusing the generated enum
 * rather than declaring a parallel union means a role added by a migration is
 * immediately visible to the type checker instead of being silently absent from
 * the application's model.
 *
 * A role is a *label*, not an authority. The mapping from role to capability
 * lives in `role-permissions.ts`, and even there a role only describes what the
 * application should offer; the database decides what is actually readable.
 */
export const APP_ROLES = [
  "PLATFORM_SUPER_ADMIN",
  "ORGANIZATION_ADMIN",
  "HR_ADMIN",
  "MANAGER",
  "EMPLOYEE",
] as const satisfies readonly EnumValue<"membership_role">[];

export type AppRole = (typeof APP_ROLES)[number];

/**
 * Membership states that decide whether an organization is usable at all.
 *
 * Separate from `employee_status` on purpose. A membership is the right to use
 * the tenant; employment is the workforce record inside it. A user can be an
 * active org admin with no employee row of their own — an owner who is not on
 * the payroll — and treating a missing employee record as a failed
 * authentication would lock them out of the tenant they administer.
 */
export const ACTIVE_MEMBERSHIP_STATUS = "ACTIVE" as const satisfies EnumValue<"membership_status">;

/** Human-readable role names, for display only. Never used for logic. */
export const ROLE_LABELS: Readonly<Record<AppRole, string>> = {
  PLATFORM_SUPER_ADMIN: "Platform administrator",
  ORGANIZATION_ADMIN: "Organization admin",
  HR_ADMIN: "HR admin",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};

/**
 * Short role descriptions shown in the UI so a user can see what their account
 * can do, which is also the least confusing way to answer "why can't I see
 * salary?".
 */
export const ROLE_DESCRIPTIONS: Readonly<Record<AppRole, string>> = {
  PLATFORM_SUPER_ADMIN:
    "Cross-tenant platform operations. Grants no access to tenant data by itself.",
  ORGANIZATION_ADMIN:
    "Full control of this organization, including people, settings and membership.",
  HR_ADMIN: "People operations for this organization, including compensation records.",
  MANAGER: "Supervises a reporting team within this organization.",
  EMPLOYEE: "Works within this organization and sees their own records.",
};
