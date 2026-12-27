// The same amount of work in another mode of DOM-007 §4.
import type { DailyMinutes, Minutes } from "./dates";
import { capacityOver, dailyLoad, type Effort, type EffortMode } from "./load";

export type Conversion = {
  /** In the new mode: basis points for "percent", otherwise minutes. */
  value: number;
  /** What it adds up to. */
  total: Minutes;
  /** False when the limits or whole numbers of the new mode change the total. */
  keepsTotal: boolean;
};

/** `null` when the dates hold no capacity, so that there is nothing to convert against. */
export function convertEffort(
  effort: Effort,
  mode: EffortMode,
  capacity: DailyMinutes,
): Conversion | null {
  const days = capacityOver(effort, capacity).filter(([, minutes]) => minutes > 0);
  if (days.length === 0) return null;
  const available = days.reduce((sum, [, minutes]) => sum + minutes, 0);
  const totalOf = (work: Effort) =>
    Object.values(dailyLoad(work, capacity)).reduce((sum, minutes) => sum + minutes, 0);
  const total = totalOf(effort);
  const within = (value: number, least: number, most: number) =>
    Math.min(most, Math.max(least, Math.round(value)));
  const values: Record<EffortMode, number> = {
    percent: within((total * 10_000) / available, 100, 10_000),
    minutes_per_day: within(total / days.length, 1, 1440),
    total_minutes: Math.max(1, total),
  };
  const value = mode === effort.mode ? effort.value : values[mode];
  const converted = totalOf({ ...effort, mode, value });
  return { value, total: converted, keepsTotal: converted === total };
}
