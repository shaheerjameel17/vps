// The staffing needs that the estimates of unstaffed tasks ask for (DOM-007 §9).
import type { BusinessDate, DailyMinutes, Minutes } from "./dates";

export type EstimatedWork = {
  /** The role that does the task; `null` when nothing says. */
  roleId: string | null;
  /** The estimate less the time logged; `null` without an estimate. */
  remaining: Minutes | null;
  startDate: BusinessDate | null;
  dueDate: BusinessDate | null;
};

export type BookedEffort = {
  roleId: string;
  /** Allocated minutes of people in the role, and the unfilled minutes of its open needs. */
  days: DailyMinutes;
};

export type NeedProposal = {
  roleId: string;
  startDate: BusinessDate;
  endDate: BusinessDate;
  estimated: Minutes;
  /** What is booked for the role in these dates already. */
  covered: Minutes;
  /** What is left to ask for. */
  minutes: Minutes;
};

export type NeedProposals = {
  proposals: NeedProposal[];
  /** Tasks left out because nothing says which role does them. */
  withoutRole: number;
  /** Tasks left out because they have no estimate. */
  unestimated: number;
};

export function needsFromEstimates(input: {
  today: BusinessDate;
  /** The project's end, where work without a due date ends. */
  endDate: BusinessDate;
  work: readonly EstimatedWork[];
  booked: readonly BookedEffort[];
}): NeedProposals {
  const { today, endDate, booked } = input;
  const estimated = input.work.filter(({ remaining }) => remaining !== null);
  const open = estimated.filter(({ remaining }) => (remaining ?? 0) > 0);
  const byRole = Map.groupBy(open, ({ roleId }) => roleId);
  const proposals = [...byRole].flatMap(([roleId, work]) => {
    if (roleId === null) return [];
    const starts = work.map((item) => item.startDate ?? today).sort();
    const ends = work.map((item) => item.dueDate ?? endDate).sort();
    // Late work still has to be done, and nobody can be asked for in the past.
    const start = later(starts[0] ?? today, today);
    const end = later(ends.at(-1) ?? endDate, start);
    const effort = work.reduce((sum, { remaining }) => sum + (remaining ?? 0), 0);
    const covered = booked
      .filter((entry) => entry.roleId === roleId)
      .flatMap(({ days }) => Object.entries(days))
      .filter(([date]) => date >= start && date <= end)
      .reduce((sum, [, minutes]) => sum + minutes, 0);
    const minutes = effort - covered;
    return minutes > 0
      ? [{ roleId, startDate: start, endDate: end, estimated: effort, covered, minutes }]
      : [];
  });
  return {
    proposals,
    withoutRole: byRole.get(null)?.length ?? 0,
    unestimated: input.work.length - estimated.length,
  };
}

const later = (a: BusinessDate, b: BusinessDate) => (a > b ? a : b);
