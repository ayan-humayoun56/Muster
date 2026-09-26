/**
 * Demonstration data for the landing page product illustrations.
 *
 * None of these figures describe a real customer, a real organization or
 * measured product performance. They exist to make the interface legible.
 * Nothing here is fetched, and no business metric is calculated from it.
 */

export type AttendanceStatus = "present" | "late" | "leave" | "absent";

export const ATTENDANCE_SUMMARY: ReadonlyArray<{
  status: AttendanceStatus;
  label: string;
  count: number;
}> = [
  { status: "present", label: "Present", count: 12 },
  { status: "late", label: "Late", count: 2 },
  { status: "leave", label: "Leave", count: 1 },
  { status: "absent", label: "Absent", count: 0 },
];

export type TaskState = "done" | "active" | "open" | "blocked";

export const TODAY_TASKS: ReadonlyArray<{
  title: string;
  meta: string;
  state: TaskState;
}> = [
  { title: "Patient follow-up calls", meta: "Completed 09:40", state: "done" },
  { title: "Inventory count, shelf 4", meta: "Completed 11:15", state: "done" },
  { title: "Monthly stock report", meta: "Due today, 16:00", state: "active" },
  { title: "Supplier invoice approval", meta: "Waiting on finance", state: "blocked" },
  { title: "Roster next week", meta: "Due tomorrow", state: "open" },
];

export const TEAM_RATES: ReadonlyArray<{ label: string; value: number }> = [
  { label: "Task completion", value: 84 },
  { label: "On-time completion", value: 91 },
  { label: "Attendance", value: 96 },
];

/** Per-person attendance record for the roster illustration. */
export const ATTENDANCE_ROSTER: ReadonlyArray<{
  name: string;
  initials: string;
  time: string;
  status: AttendanceStatus;
}> = [
  { name: "Amara Osei", initials: "AO", time: "08:52", status: "present" },
  { name: "Daniel Ruiz", initials: "DR", time: "09:04", status: "present" },
  { name: "Priya Nair", initials: "PN", time: "09:31", status: "late" },
  { name: "Tomas Weber", initials: "TW", time: "08:47", status: "present" },
  { name: "Lena Fischer", initials: "LF", time: "—", status: "leave" },
];

/** Task board used by the task management illustration. */
export const TASK_BOARD: ReadonlyArray<{
  title: string;
  owner: string;
  due: string;
  priority: "High" | "Normal";
  state: TaskState;
}> = [
  {
    title: "Reconcile supplier invoices",
    owner: "Daniel Ruiz",
    due: "Today, 16:00",
    priority: "High",
    state: "active",
  },
  {
    title: "Prepare weekly stock report",
    owner: "Amara Osei",
    due: "Today, 18:00",
    priority: "Normal",
    state: "done",
  },
  {
    title: "Confirm delivery window",
    owner: "Tomas Weber",
    due: "Overdue 1 day",
    priority: "High",
    state: "blocked",
  },
  {
    title: "Publish next week roster",
    owner: "Priya Nair",
    due: "Tomorrow, 10:00",
    priority: "Normal",
    state: "open",
  },
];

/** Manager visibility panel: grouped exceptions rather than raw counts. */
export const ATTENTION_ITEMS: ReadonlyArray<{
  label: string;
  detail: string;
  tone: "warning" | "danger" | "info";
}> = [
  { label: "2 overdue tasks", detail: "Stock and supplier", tone: "danger" },
  { label: "1 missing checkout", detail: "Yesterday, closing shift", tone: "warning" },
  { label: "3 pending approvals", detail: "Invoices and timesheets", tone: "info" },
];

/** Morning Muster briefing illustration. */
export const MORNING_MUSTER_BRIEFING = {
  date: "Monday, 21 September",
  attendance: [
    { label: "Present", count: 14 },
    { label: "Late", count: 2 },
    { label: "Leave", count: 1 },
  ],
  work: [
    { label: "Assigned", count: 27 },
    { label: "Completed", count: 19 },
    { label: "In progress", count: 5 },
    { label: "Need attention", count: 3 },
  ],
  attention: [
    "2 overdue tasks",
    "1 missing checkout",
    "1 approval pending",
  ],
} as const;

/** Performance illustration: trend observation, with the evidence behind it. */
export const PERFORMANCE_OBSERVATION = {
  title: "Task completion held steady through the month",
  body: "Delivery stayed above target in weeks one to three, then fell in the final week as three supplier-dependent tasks passed their deadlines.",
  evidence: [
    { label: "On-time completion", value: "94%" },
    { label: "Attendance", value: "98%" },
    { label: "Tasks past deadline", value: "3" },
  ],
  review: "3 tasks exceeded their deadlines during the final week.",
} as const;
