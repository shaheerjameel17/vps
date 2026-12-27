// How much of a staffing need its allocations cover (DOM-007 §3 and §5).
import type { BusinessDate, DailyMinutes, Minutes } from "./dates";
import { dailyLoad, type Effort } from "./load";

type Coverage = {
  demand: Minutes;
  covered: Minutes;
  /** Counted day by day: too much help on one day never fills another. */
  unfilled: Minutes;
  weightedUnfilled: Minutes;
};
export type NeedCoverageDay = Coverage & { date: BusinessDate };
export type NeedCoverage = Coverage & { days: NeedCoverageDay[] };

export function needCoverage(input: {
  need: Effort;
  /** The capacity of the organization's standard day over the dates of the need. */
  standard: DailyMinutes;
  /** The project's: 0 to 100 while tentative, 100 when committed. */
  probability: number;
  /** The daily load of each allocation linked to the need. */
  loads: readonly DailyMinutes[];
}): NeedCoverage {
  const days = Object.entries(dailyLoad(input.need, input.standard)).map(
    ([date, demand]) => {
      const covered = input.loads.reduce((sum, load) => sum + (load[date] ?? 0), 0);
      const unfilled = Math.max(0, demand - covered);
      const weightedUnfilled = Math.floor((unfilled * input.probability + 50) / 100);
      return { date, demand, covered, unfilled, weightedUnfilled };
    },
  );
  const total = (key: keyof Coverage) => days.reduce((sum, day) => sum + day[key], 0);
  return {
    days,
    demand: total("demand"),
    covered: total("covered"),
    unfilled: total("unfilled"),
    weightedUnfilled: total("weightedUnfilled"),
  };
}
