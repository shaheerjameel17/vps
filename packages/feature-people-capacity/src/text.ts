import type { people, staffing } from "@vps/contracts";
import type { QueryResult } from "@vps/api-client";
import { daysText, percentText } from "@vps/api-client/format";
import { formatDuration, type BusinessDate, type StatusLabelTone } from "@vps/ui";

export type PersonDetails = QueryResult<typeof people.person>;
export type StaffingDetails = QueryResult<typeof staffing.projectStaffing>;
export type EffortMode = (typeof staffing.effortModes)[number];
export type Effort = {
  startDate: string;
  endDate: string;
  mode: EffortMode;
  value: number;
};

/** The server sends dates as text in this form (ARC-004 §3). */
export const day = (date: string) => date as BusinessDate;

export const isTentative = (project: { status: string }) =>
  project.status === "tentative";

/** "50%", "4h a day" or "120h in all". */
export function effortText({ mode, value }: Pick<Effort, "mode" | "value">): string {
  if (mode === "percent") return percentText(value);
  const time = formatDuration(value);
  return mode === "minutes_per_day" ? `${time} a day` : `${time} in all`;
}

export const closedReasons = { holiday: "Holiday", time_off: "Time off" } as const;

export const timeOffStatuses: Record<
  PersonDetails["timeOff"][number]["status"],
  { label: string; tone: StatusLabelTone }
> = {
  pending: { label: "Waiting for approval", tone: "attention" },
  approved: { label: "Approved", tone: "success" },
  cancelled: { label: "Declined or withdrawn", tone: "neutral" },
};

const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Days with the same time together: "Mon–Thu 8h, Fri 4h". */
export function patternText(minutes: readonly number[]): string {
  const parts: string[] = [];
  for (let start = 0; start < minutes.length;) {
    let end = start;
    while (end + 1 < minutes.length && minutes[end + 1] === minutes[start]) end += 1;
    const time = minutes[start] ?? 0;
    if (time > 0) {
      const names = end > start ? `${dayNames[start]}–${dayNames[end]}` : dayNames[start];
      parts.push(`${names} ${formatDuration(time)}`);
    }
    start = end + 1;
  }
  return parts.join(", ") || "No working days";
}

/** Runs of days with the same number of minutes over: "14–16 Dec 2026: 4h over". */
export function overText(
  days: readonly { date: string; capacity: number }[],
  conflicts: readonly { date: string; excess: number }[],
): string[] {
  const excess = new Map(conflicts.map((entry) => [entry.date, entry.excess]));
  const runs: { start: string; end: string; excess: number }[] = [];
  let isRunning = false;
  for (const { date, capacity } of days) {
    const over = excess.get(date);
    const last = runs.at(-1);
    if (over === undefined) {
      // A weekend or a day off does not end a run.
      if (capacity > 0) isRunning = false;
    } else if (isRunning && last?.excess === over) last.end = date;
    else {
      runs.push({ start: date, end: date, excess: over });
      isRunning = true;
    }
  }
  return runs.map(
    (run) => `${daysText(run.start, run.end)}: ${formatDuration(run.excess)} over`,
  );
}
