// What a person's days hold (DOM-007 §5 to §7).
import { eachDate, type BusinessDate, type DailyMinutes, type Minutes } from "./dates";
import { dailyLoad, type Effort } from "./load";

export type ProjectStatus =
  "tentative" | "confirmed" | "active" | "on_hold" | "completed" | "cancelled";
export type ProjectCategory = "pipeline" | "committed" | "closed";

/** DOM-003 §3. */
export function projectCategory(status: ProjectStatus): ProjectCategory {
  if (status === "tentative") return "pipeline";
  return status === "completed" || status === "cancelled" ? "closed" : "committed";
}

/** An allocation, with what its project says about it. */
export type AllocatedWork = Effort & {
  status: ProjectStatus;
  /** 0 to 100, read only while the project is tentative. */
  probability: number;
  isBillable: boolean;
};

/** The letters are those of DOM-007 §5. */
export type DayMeasures = {
  date: BusinessDate;
  /** K */
  capacity: Minutes;
  /** C */
  committed: Minutes;
  /** The part of C that is billable (§6). */
  committedBillable: Minutes;
  /** T */
  tentative: Minutes;
  /** Tw, to the nearest whole minute of the day */
  weightedTentative: Minutes;
  /** A, below 0 when overbooked */
  availability: Minutes;
  /** O */
  overallocation: Minutes;
  /** F */
  free: Minutes;
  /** B */
  expectedBench: Minutes;
};

/** The capacity has to cover the dates asked for and those of every allocation. */
export function dailyMeasures(input: {
  startDate: BusinessDate;
  endDate: BusinessDate;
  capacity: DailyMinutes;
  work: readonly AllocatedWork[];
}): DayMeasures[] {
  const { startDate, endDate, capacity } = input;
  const open = input.work
    .filter(
      (work) =>
        projectCategory(work.status) !== "closed" &&
        work.startDate <= endDate &&
        work.endDate >= startDate,
    )
    .map((work) => ({ ...work, load: dailyLoad(work, capacity) }));
  const committedWork = open.filter(({ status }) => status !== "tentative");
  const tentativeWork = open.filter(({ status }) => status === "tentative");
  return eachDate(startDate, endDate).map((date) => {
    const on = ({ load }: { load: DailyMinutes }) => load[date] ?? 0;
    const total = (work: typeof open) => work.reduce((sum, each) => sum + on(each), 0);
    const available = capacity[date];
    if (available === undefined) {
      throw new RangeError("The capacity does not cover the dates.");
    }
    const committed = total(committedWork);
    const weightedTentative = Math.floor(
      (tentativeWork.reduce((sum, each) => sum + on(each) * each.probability, 0) + 50) /
        100,
    );
    const availability = available - committed;
    return {
      date,
      capacity: available,
      committed,
      committedBillable: total(committedWork.filter(({ isBillable }) => isBillable)),
      tentative: total(tentativeWork),
      weightedTentative,
      availability,
      overallocation: Math.max(0, -availability),
      free: Math.max(0, availability),
      expectedBench: Math.max(0, availability - weightedTentative),
    };
  });
}

export type ConflictDay = {
  date: BusinessDate;
  capacity: Minutes;
  committed: Minutes;
  excess: Minutes;
};

/** Committed work over capacity. Tentative work never makes a conflict (DOM-007 §7). */
export function conflictsIn(days: readonly DayMeasures[]): ConflictDay[] {
  return days
    .filter(({ overallocation }) => overallocation > 0)
    .map(({ date, capacity, committed, overallocation }) => ({
      date,
      capacity,
      committed,
      excess: overallocation,
    }));
}

/** The dates that only tentative work pushes over capacity: worth a warning. */
export function tentativeOverloadIn(days: readonly DayMeasures[]): BusinessDate[] {
  return days
    .filter(
      ({ capacity, committed, tentative }) =>
        committed <= capacity && committed + tentative > capacity,
    )
    .map(({ date }) => date);
}

/** Shares of net capacity. `null` where there is none: shown as "—", never as 0%. */
export type Utilization = {
  planned: number | null;
  plannedBillable: number | null;
  forecast: number | null;
};

/** Of one person, or of a group: pass the days of all of them, and the sums are divided. */
export function utilization(days: readonly DayMeasures[]): Utilization {
  const total = (minutes: (day: DayMeasures) => Minutes) =>
    days.reduce((sum, day) => sum + minutes(day), 0);
  const capacity = total((day) => day.capacity);
  const share = (minutes: Minutes) => (capacity === 0 ? null : minutes / capacity);
  return {
    planned: share(total((day) => day.committed)),
    plannedBillable: share(total((day) => day.committedBillable)),
    forecast: share(total((day) => day.committed + day.weightedTentative)),
  };
}
