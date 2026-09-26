import {
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDot,
  CircleSlash,
  Clock,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import type { AttendanceStatus, TaskState } from "../data/demo-data";

/**
 * Status presentation.
 *
 * Every status is expressed as icon + text label, with colour as additional
 * reinforcement only. This is a hard accessibility requirement: a user must
 * be able to read "Late" without distinguishing amber from green, and must be
 * able to read it at all without seeing the icon.
 */

type Tone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success: "text-status-success",
  warning: "text-status-warning",
  danger: "text-status-danger",
  info: "text-status-info",
  neutral: "text-muted-foreground",
};

const SURFACE_CLASS: Record<Tone, string> = {
  success: "bg-status-success/10",
  warning: "bg-status-warning/10",
  danger: "bg-status-danger/10",
  info: "bg-status-info/10",
  neutral: "bg-muted",
};

const ATTENDANCE: Record<
  AttendanceStatus,
  { label: string; icon: LucideIcon; tone: Tone }
> = {
  present: { label: "Present", icon: CircleCheck, tone: "success" },
  late: { label: "Late", icon: Clock, tone: "warning" },
  leave: { label: "Leave", icon: CircleSlash, tone: "info" },
  absent: { label: "Absent", icon: CircleAlert, tone: "danger" },
};

const TASK: Record<TaskState, { label: string; icon: LucideIcon; tone: Tone }> = {
  done: { label: "Completed", icon: CircleCheck, tone: "success" },
  active: { label: "In progress", icon: CircleDot, tone: "info" },
  open: { label: "Not started", icon: Circle, tone: "neutral" },
  blocked: { label: "Blocked", icon: TriangleAlert, tone: "warning" },
};

export function AttendanceStatusIcon({
  status,
  className,
}: {
  status: AttendanceStatus;
  className?: string;
}) {
  const { icon: Icon, tone } = ATTENDANCE[status];
  return <Icon aria-hidden="true" strokeWidth={2} className={className ?? TONE_CLASS[tone]} />;
}

export function attendanceLabel(status: AttendanceStatus): string {
  return ATTENDANCE[status].label;
}

export function attendanceTone(status: AttendanceStatus): Tone {
  return ATTENDANCE[status].tone;
}

export function taskLabel(state: TaskState): string {
  return TASK[state].label;
}

export function taskTone(state: TaskState): Tone {
  return TASK[state].tone;
}

export function TaskStateIcon({
  state,
  className,
}: {
  state: TaskState;
  className?: string;
}) {
  const { icon: Icon, tone } = TASK[state];
  return <Icon aria-hidden="true" strokeWidth={2} className={className ?? TONE_CLASS[tone]} />;
}

export { SURFACE_CLASS, TONE_CLASS, type Tone };

/**
 * Small status chip used inside the product illustrations.
 *
 * The label is always rendered as text, so the chip never relies on colour.
 */
export function StatusChip({
  label,
  tone,
  icon: Icon,
  className,
}: {
  label: string;
  tone: Tone;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-meta whitespace-nowrap",
        SURFACE_CLASS[tone],
        TONE_CLASS[tone],
        className ?? "",
      ].join(" ")}
    >
      {Icon ? <Icon aria-hidden="true" strokeWidth={2.5} className="size-3.5" /> : null}
      {label}
    </span>
  );
}
