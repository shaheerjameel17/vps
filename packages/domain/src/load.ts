// The minutes that an allocation or a need takes on each day (DOM-007 §4).
import { eachDate, type BusinessDate, type DailyMinutes, type Minutes } from "./dates";

export type EffortMode = "percent" | "minutes_per_day" | "total_minutes";

export type Effort = {
  startDate: BusinessDate;
  endDate: BusinessDate;
  mode: EffortMode;
  /** Basis points for "percent" (10,000 is 100%), otherwise minutes. */
  value: number;
};

/** The capacity has to cover the whole range: a total is spread over all of it. */
export function dailyLoad(effort: Effort, capacity: DailyMinutes): DailyMinutes {
  const days = capacityOver(effort, capacity);
  if (effort.mode === "total_minutes") return spread(effort.value, days);
  const minutesOn =
    effort.mode === "minutes_per_day"
      ? () => effort.value
      : // Half a minute rounds up, in whole numbers.
        (minutes: Minutes) => Math.floor((minutes * effort.value + 5000) / 10_000);
  return Object.fromEntries(
    days.map(([date, minutes]) => [date, minutes === 0 ? 0 : minutesOn(minutes)]),
  );
}

/** Without any, a new allocation fails with NO_CAPACITY_IN_RANGE. */
export function hasCapacity(effort: Effort, capacity: DailyMinutes): boolean {
  return capacityOver(effort, capacity).some(([, minutes]) => minutes > 0);
}

/**
 * The part of the effort inside a window. Its days hold the same minutes as before. Only a
 * total stays as it is, because it is spread over all of its dates.
 */
export function within<Work extends Effort>(
  effort: Work,
  startDate: BusinessDate,
  endDate: BusinessDate,
): Work {
  if (effort.mode === "total_minutes") return effort;
  return {
    ...effort,
    startDate: effort.startDate > startDate ? effort.startDate : startDate,
    endDate: effort.endDate < endDate ? effort.endDate : endDate,
  };
}

/**
 * The effort when it ends earlier: the days until then keep their minutes, so a total loses
 * what was planned later. `null` when nothing is left.
 */
export function endingOn(
  effort: Effort,
  lastDay: BusinessDate,
  capacity: DailyMinutes,
): Effort | null {
  if (effort.startDate > lastDay) return null;
  if (effort.endDate <= lastDay) return effort;
  if (effort.mode !== "total_minutes") return { ...effort, endDate: lastDay };
  const value = Object.entries(dailyLoad(effort, capacity))
    .filter(([date]) => date <= lastDay)
    .reduce((sum, [, minutes]) => sum + minutes, 0);
  return value === 0 ? null : { ...effort, endDate: lastDay, value };
}

export function capacityOver(
  { startDate, endDate }: Effort,
  capacity: DailyMinutes,
): [BusinessDate, Minutes][] {
  return eachDate(startDate, endDate).map((date) => {
    const minutes = capacity[date];
    if (minutes === undefined) {
      throw new RangeError("The capacity does not cover the whole range.");
    }
    return [date, minutes];
  });
}

/** In proportion to capacity. The largest remainders get the odd minutes, later dates first. */
function spread(total: Minutes, days: [BusinessDate, Minutes][]): DailyMinutes {
  const available = days.reduce((sum, [, minutes]) => sum + minutes, 0);
  if (available === 0) return Object.fromEntries(days);
  const shares = days.map(([date, minutes]) => ({
    date,
    minutes: Math.floor((total * minutes) / available),
    remainder: (total * minutes) % available,
  }));
  const odd = total - shares.reduce((sum, { minutes }) => sum + minutes, 0);
  const rounded = shares
    .filter(({ remainder }) => remainder > 0)
    .sort((a, b) => b.remainder - a.remainder || (a.date < b.date ? 1 : -1))
    .slice(0, odd);
  for (const share of rounded) share.minutes += 1;
  return Object.fromEntries(shares.map(({ date, minutes }) => [date, minutes]));
}
