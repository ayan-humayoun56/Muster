import type { Permission } from "@/features/authorization/lib/permissions";
import { hasAnyPermission } from "@/features/authorization/lib/role-permissions";
import { PROTECTED_ROUTES } from "./routes";

/**
 * Navigation model.
 *
 * Groups, items and the permission each item needs. Declared as data so the
 * sidebar renders from one list and the tests can assert against the same list —
 * a hand-written `<Link>` per page would let a route and its permission drift
 * apart silently.
 *
 * ## An item is shown when any of its permissions is held
 *
 * A capability like team attendance is held by three different roles, so items
 * declare `permissions: [...]` as alternatives rather than a single value. An
 * item with an empty list is available to every signed-in member.
 *
 * ## Hiding an item is not authorization
 *
 * This list decides what the interface offers. It grants nothing. Each protected
 * page independently calls a guard, and the database decides which rows a query may
 * return. A user who edits their way to a hidden link reaches a server-side guard
 * and then RLS — not this array.
 */
export type NavigationItem = {
  label: string;
  href: string;
  /** Capabilities that reveal this item. Empty means always shown. */
  permissions: readonly Permission[];
  /**
   * Whether the item is about the caller's own employee record.
   *
   * Hidden when the caller has no such record. Declared per item rather than by a
   * route convention, so a self-scoped page added later is not automatically visible
   * to an account that cannot render it.
   */
  requiresEmployeeRecord?: boolean;
  /**
   * Short line shown under the label on the mobile drawer. Omitted where the
   * label is already self-explanatory.
   */
  description?: string;
};

export type NavigationGroup = {
  /** Section heading. Rendered as a non-interactive label, not a link. */
  label: string;
  items: readonly NavigationItem[];
};

export const NAVIGATION: readonly NavigationGroup[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: PROTECTED_ROUTES.dashboard, permissions: [] }],
  },
  {
    label: "My work",
    items: [
      {
        label: "My tasks",
        href: PROTECTED_ROUTES.myTasks,
        permissions: [],
        requiresEmployeeRecord: true,
        description: "Tasks assigned to you.",
      },
      {
        label: "Attendance",
        href: PROTECTED_ROUTES.myAttendance,
        permissions: [],
        requiresEmployeeRecord: true,
        description: "Your own attendance record.",
      },
      {
        label: "Goals",
        href: PROTECTED_ROUTES.myGoals,
        permissions: [],
        requiresEmployeeRecord: true,
        description: "Your goals and key results.",
      },
    ],
  },
  {
    label: "Team",
    items: [
      {
        label: "Team overview",
        href: PROTECTED_ROUTES.team,
        permissions: ["attendance.view_team", "tasks.view_team", "performance.view_team"],
        description: "Your reporting team.",
      },
    ],
  },
  {
    label: "People",
    items: [
      {
        label: "Employees",
        href: PROTECTED_ROUTES.employees,
        permissions: ["employees.view"],
      },
      {
        label: "Departments",
        href: PROTECTED_ROUTES.departments,
        permissions: ["departments.manage", "employees.view"],
      },
    ],
  },
  {
    label: "Performance",
    items: [
      {
        label: "Reviews",
        href: PROTECTED_ROUTES.reviews,
        permissions: ["performance.review"],
      },
      {
        label: "Reports",
        href: PROTECTED_ROUTES.reports,
        permissions: ["ai.view_reports", "performance.view_all"],
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        label: "Leave",
        href: PROTECTED_ROUTES.leave,
        permissions: ["leave.view_self", "leave.view_team", "leave.approve"],
      },
      {
        label: "Notifications",
        href: PROTECTED_ROUTES.notifications,
        permissions: ["notifications.view"],
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Organization",
        href: PROTECTED_ROUTES.organization,
        permissions: ["organization.manage"],
      },
      {
        label: "Settings",
        href: PROTECTED_ROUTES.settings,
        permissions: ["branches.manage", "departments.manage", "organization.manage"],
      },
      {
        // Audit is deliberately separate from Settings. An organization admin
        // reaching the audit trail through "Settings" would blur the fact that
        // reading it is a distinct, sensitive capability.
        label: "Audit log",
        href: PROTECTED_ROUTES.auditLog,
        permissions: ["audit.view"],
      },
    ],
  },
];

/** Flattened items, in declaration order. Used by tests and by the mobile drawer. */
export function allNavigationItems(): NavigationItem[] {
  return NAVIGATION.flatMap((group) => [...group.items]);
}

/**
 * The groups a user should see, with the items they can reach.
 *
 * A group with no visible items is dropped entirely rather than rendered as an
 * empty heading, which would imply there is something underneath it.
 */
/**
 * The groups and items a given account may see.
 *
 * Two independent filters, in this order.
 *
 * Permissions first, then the employee-record requirement. Order does not change
 * the outcome — both are conjunctive — but reading it this way keeps each test
 * answering one question, and keeps the reason a link is missing diagnosable.
 *
 * `hasEmployeeRecord` defaults to `true` so an existing caller that only knows
 * about permissions keeps its current behaviour. The fail-open default is safe here
 * because it is a *display* default and the pages behind these links call
 * `requireEmployee` regardless — a wrong `true` costs a redirect, not access.
 */
export function visibleNavigation(
  granted: ReadonlySet<Permission> | null | undefined,
  hasEmployeeRecord = true,
): NavigationGroup[] {
  return NAVIGATION.flatMap((group) => {
    const items = group.items.filter(
      (item) =>
        (item.permissions.length === 0 || hasAnyPermission(granted, item.permissions)) &&
        (!item.requiresEmployeeRecord || hasEmployeeRecord),
    );
    return items.length > 0 ? [{ ...group, items }] : [];
  });
}
