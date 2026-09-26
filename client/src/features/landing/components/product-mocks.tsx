import {
  ATTENDANCE_ROSTER,
  ATTENDANCE_SUMMARY,
  ATTENTION_ITEMS,
  MORNING_MUSTER_BRIEFING,
  PERFORMANCE_OBSERVATION,
  TASK_BOARD,
  TEAM_RATES,
  TODAY_TASKS,
} from "../data/demo-data";
import { HERO, MORNING_MUSTER, PERFORMANCE } from "../content/landing-copy";
import {
  AttendanceStatusIcon,
  StatusChip,
  TaskStateIcon,
  attendanceLabel,
  attendanceTone,
  taskLabel,
  taskTone,
} from "./status";
import { DemoNotice, Meter, MockBody, MockFrame, MockTitle, Stat } from "./mock-frame";

/* ------------------------------------------------------------------ *
 * Hero product preview: the "Today" workspace
 * ------------------------------------------------------------------ */

export function ProductPreview() {
  return (
    <div className="flex flex-col gap-3">
      <MockFrame label={HERO.previewCaption}>
        <MockBody className="flex flex-col gap-4">
          {/* Attendance summary */}
          <div className="flex flex-col gap-3">
            <MockTitle>Today</MockTitle>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {ATTENDANCE_SUMMARY.map((item) => (
                <div
                  key={item.status}
                  className="flex flex-col gap-1.5 rounded-lg border border-border bg-secondary/40 p-4 transition-[background-color,border-color] duration-200 hover:border-navy/20 hover:bg-secondary/70"
                >
                  <dt className="flex items-center gap-1.5 text-meta text-muted-foreground">
                    <AttendanceStatusIcon status={item.status} className="size-3.5" />
                    {item.label}
                  </dt>
                  <dd className="text-title font-medium tabular-nums text-navy">{item.count}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Today's work */}
          <div className="flex flex-col gap-2">
            <MockTitle>Today&rsquo;s work</MockTitle>
            <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
              {TODAY_TASKS.map((task) => (
                <li key={task.title} className="flex items-center gap-2.5 bg-card px-3 py-3 transition-colors duration-200 hover:bg-secondary/70 sm:gap-3 sm:px-4">
                  <TaskStateIcon state={task.state} className="size-4 shrink-0" />
                  <span className="line-clamp-2 min-w-0 flex-1 text-small">{task.title}</span>
                  <span className="shrink-0 text-meta text-muted-foreground tabular-nums">
                    {task.meta}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Team rates */}
          <div className="flex flex-col gap-2">
            <MockTitle>Team activity</MockTitle>
            <div className="flex flex-col gap-3.5 rounded-lg border border-border p-5">
              {TEAM_RATES.map((rate) => (
                <Meter key={rate.label} label={rate.label} value={rate.value} />
              ))}
            </div>
          </div>
        </MockBody>
      </MockFrame>
      <DemoNotice />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Attendance illustration
 * ------------------------------------------------------------------ */

export function AttendanceMock() {
  return (
    <MockFrame label="Attendance view showing a day's check-ins and statuses.">
      <MockBody className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-meta text-muted-foreground">Tuesday, 22 September</p>
          <p className="text-section font-medium">12 present, 2 late</p>
        </div>

        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
          {ATTENDANCE_ROSTER.map((person) => (
            <li key={person.name} className="flex items-center gap-2.5 bg-card px-3 py-3 transition-colors duration-200 hover:bg-secondary/70 sm:gap-3 sm:px-4">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-meta text-muted-foreground"
              >
                {person.initials}
              </span>
                  <span className="line-clamp-2 min-w-0 flex-1 text-small">{person.name}</span>
              <span className="shrink-0 text-meta text-muted-foreground tabular-nums">
                {person.time}
              </span>
              <StatusChip
                label={attendanceLabel(person.status)}
                tone={attendanceTone(person.status)}
                icon={undefined}
              />
            </li>
          ))}
        </ul>

        <div className="flex items-start gap-2.5 rounded-lg border border-status-warning/30 bg-status-warning/10 p-4">
          <AttendanceStatusIcon status="late" className="mt-0.5 size-4 shrink-0" />
          <p className="text-small text-status-warning">
            1 missing checkout flagged for review
          </p>
        </div>
      </MockBody>
    </MockFrame>
  );
}

/* ------------------------------------------------------------------ *
 * Task management illustration
 * ------------------------------------------------------------------ */

export function TaskMock() {
  return (
    <MockFrame label="Task list showing owner, due date, priority and state.">
      <MockBody className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-section font-medium">This week</p>
          <span className="text-meta text-muted-foreground">4 tasks</span>
        </div>

        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
          {TASK_BOARD.map((task) => (
            <li key={task.title} className="flex flex-col gap-2 bg-card px-3 py-3">
              <div className="flex items-center gap-2">
                <TaskStateIcon state={task.state} className="size-4 shrink-0" />
                <span className="line-clamp-2 min-w-0 flex-1 text-small font-medium">
                  {task.title}
                </span>
                <StatusChip label={taskLabel(task.state)} tone={taskTone(task.state)} />
              </div>
              <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-6 text-meta text-muted-foreground">
                <div className="flex gap-1">
                  <dt className="sr-only">Owner</dt>
                  <dd>{task.owner}</dd>
                </div>
                <div className="flex gap-1">
                  <dt className="sr-only">Due</dt>
                  <dd className={task.due.startsWith("Overdue") ? "text-status-danger" : undefined}>
                    {task.due}
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt className="sr-only">Priority</dt>
                  <dd>{task.priority} priority</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </MockBody>
    </MockFrame>
  );
}

/* ------------------------------------------------------------------ *
 * Team visibility illustration
 * ------------------------------------------------------------------ */

export function VisibilityMock() {
  return (
    <MockFrame label="Manager view grouping items that need attention.">
      <MockBody className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Present" value={18} />
          <Stat label="Late" value={2} />
          <Stat label="Overdue" value={5} />
          <Stat label="Blocked" value={2} />
        </div>

        <div className="flex flex-col gap-2">
          <MockTitle>Needs attention</MockTitle>
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
            {ATTENTION_ITEMS.map((item) => (
              <li key={item.label} className="flex items-center gap-2.5 bg-card px-3 py-3 transition-colors duration-200 hover:bg-secondary/70 sm:gap-3 sm:px-4">
                <span className="min-w-0 flex-1">
                  <span className="block text-small">{item.label}</span>
                  <span className="block text-meta text-muted-foreground">{item.detail}</span>
                </span>
                <StatusChip
                  label={item.tone === "danger" ? "Overdue" : item.tone === "warning" ? "Review" : "Pending"}
                  tone={item.tone}
                />
              </li>
            ))}
          </ul>
        </div>
      </MockBody>
    </MockFrame>
  );
}

/* ------------------------------------------------------------------ *
 * Morning Muster briefing
 * ------------------------------------------------------------------ */

export function MorningMusterMock() {
  const brief = MORNING_MUSTER_BRIEFING;

  return (
    <MockFrame
      label={`Morning Muster: a daily operational summary for ${brief.date}.`}
      className="border-navy/15"
    >
      {/* Briefing header */}
      <div className="flex flex-col gap-1 border-b border-border bg-navy px-4 py-4 sm:px-5">
        <p className="text-meta uppercase tracking-[0.14em] text-primary-foreground/70">
          {MORNING_MUSTER.eyebrow}
        </p>
        <p className="text-section font-medium text-primary-foreground">{brief.date}</p>
      </div>

      <MockBody className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-meta uppercase tracking-[0.1em] text-muted-foreground">Attendance</p>
          <p className="text-small">
            {brief.attendance.map((a) => `${a.count} ${a.label.toLowerCase()}`).join(" · ")}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <MockTitle>Today&rsquo;s work</MockTitle>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {brief.work.map((w) => (
              <div key={w.label} className="flex flex-col gap-0.5">
                <dt className="text-meta text-muted-foreground">{w.label}</dt>
                <dd className="text-section font-medium tabular-nums">{w.count}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-meta uppercase tracking-[0.1em] text-muted-foreground">Attention</p>
          <ul className="flex flex-col gap-2">
            {brief.attention.map((line) => (
              <li key={line} className="flex items-center gap-2 text-small">
                <AttendanceStatusIcon status="late" className="size-4 shrink-0" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </MockBody>
    </MockFrame>
  );
}

/* ------------------------------------------------------------------ *
 * Performance observation
 * ------------------------------------------------------------------ */

export function PerformanceMock() {
  const obs = PERFORMANCE_OBSERVATION;

  return (
    <MockFrame label="An assistant-written performance observation with its supporting evidence.">
      <MockBody className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-amber-soft px-2 py-0.5 text-meta text-navy">
            Assistant observation
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-section font-medium">{obs.title}</p>
          <p className="text-small text-muted-foreground">{obs.body}</p>
        </div>

        <dl className="grid grid-cols-3 gap-4 rounded-lg border border-border bg-secondary/40 p-4 transition-[background-color,border-color] duration-200 hover:border-navy/20 hover:bg-secondary/70">
          {obs.evidence.map((e) => (
            <div key={e.label} className="flex flex-col gap-0.5">
              <dt className="text-meta text-muted-foreground">{e.label}</dt>
              <dd className="text-section font-medium tabular-nums">{e.value}</dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col gap-1.5 rounded-lg border border-border p-4 transition-[background-color,border-color] duration-200 hover:border-navy/20">
          <p className="text-meta text-muted-foreground">Areas to review</p>
          <p className="text-small">{obs.review}</p>
        </div>

        <p className="text-meta text-muted-foreground">
          {PERFORMANCE.principle} Every figure above links to the records behind it.
        </p>
      </MockBody>
    </MockFrame>
  );
}
