// The scale of a time grid (Linear ENG-006 §5, §23.1; PLT-128, PLT-139). Time is counted in
// working days from the first Monday: a week is five of them, so a weekend takes no width
// and a part week is its share of `size.cell.week`.
import type { BusinessDate, DayMark } from "../types";
import { readDay } from "./businessDate";
import { formatDayNumber, weekdayOf } from "./dayMarks";

export type TimelineScale = "week" | "month" | "quarter";

const daysInWeek = 7;
const workingDays = 5;

/** How wide a week is, as a share of `size.cell.week`. */
export const weekShare: Record<TimelineScale, number> = {
  week: 1,
  month: 0.5,
  quarter: 0.25,
};

/** A length given in widths of `size.cell.week`, in working days of the scale. */
export const weeksWide = (widths: number, scale: TimelineScale): number =>
  (widths * workingDays) / weekShare[scale];

export interface DateScale {
  /** The first Monday, as a day number. */
  first: number;
  /** The last Sunday, as a day number. */
  last: number;
  /** The whole length in working days. */
  length: number;
  /** Whether the day is one of the scale's. */
  has: (day: number | null) => day is number;
  /** Where a day starts. A weekend starts, and ends, where its Friday ends. */
  at: (day: number) => number;
}

/** Whole weeks from the one with `startDate` to the one with `endDate`, or `null`. */
export function dateScale(
  startDate: BusinessDate,
  endDate: BusinessDate,
): DateScale | null {
  const start = readDay(startDate);
  const end = readDay(endDate);
  if (start === null || end === null || end < start) return null;
  const first = start - weekdayOf(start);
  const last = end - weekdayOf(end) + daysInWeek - 1;
  const at = (day: number) =>
    Math.floor((day - first) / daysInWeek) * workingDays +
    Math.min(weekdayOf(day), workingDays);
  const has = (day: number | null): day is number =>
    day !== null && day >= first && day <= last;
  return { first, last, length: at(last + 1), has, at };
}

export interface ScalePart {
  /** The first day, as a day number. */
  day: number;
  from: number;
  length: number;
  /** Empty where the part is too narrow for it. */
  label: string;
}

/** The narrowest part that can hold a label such as "Dec 2026", and one such as "Dec". */
const widePart = 1;
const narrowPart = 0.5;

/** The months of the scale, or its quarters, each with its label. */
function calendarParts(
  { first, last, at }: DateScale,
  scale: TimelineScale,
  locale: string,
  unit: "month" | "short-month" | "quarter",
): ScalePart[] {
  const monthsInQuarter = 3;
  const keyOf = (day: number) => {
    const date = new Date(day * 86_400_000);
    const month = date.getUTCMonth();
    const part = unit === "quarter" ? Math.floor(month / monthsInQuarter) : month;
    return { year: date.getUTCFullYear(), part };
  };
  const labelOf = (day: number) => {
    if (unit === "quarter") return `Q${keyOf(day).part + 1} ${keyOf(day).year}`;
    return formatDayNumber(day, locale, {
      month: "short",
      ...(unit === "month" && { year: "numeric" }),
    });
  };
  const starts = [first];
  for (let day = first + 1; day <= last; day += 1) {
    if (keyOf(day).part !== keyOf(day - 1).part) starts.push(day);
  }
  const least = weeksWide(unit === "short-month" ? narrowPart : widePart, scale);
  return starts
    .map((day, index) => {
      const from = at(day);
      const length = at(starts[index + 1] ?? last + 1) - from;
      return { day, from, length, label: length >= least ? labelOf(day) : "" };
    })
    .filter(({ length }) => length > 0);
}

/** The room today's own label takes on the second line, and a label on the line. */
const todayWidth = 0.75;
const tickWidth = 0.4;

/**
 * The two lines of the header: months over weeks, or quarters over months. A label on the
 * second line gives way to today's.
 */
export function scaleHeader(
  dates: DateScale,
  scale: TimelineScale,
  locale: string,
  todayAt: number | null,
) {
  const clearOfToday = (part: ScalePart): ScalePart =>
    todayAt !== null &&
    part.from < todayAt + weeksWide(todayWidth, scale) &&
    part.from + weeksWide(tickWidth, scale) > todayAt
      ? { ...part, label: "" }
      : part;
  if (scale === "quarter") {
    return {
      groups: calendarParts(dates, scale, locale, "quarter"),
      ticks: calendarParts(dates, scale, locale, "short-month").map(clearOfToday),
    };
  }
  const weeks = dates.length / workingDays;
  const ticks = Array.from({ length: weeks }, (_, week): ScalePart => {
    const day = dates.first + week * daysInWeek;
    return {
      day,
      from: week * workingDays,
      length: workingDays,
      label: formatDayNumber(day, locale, { day: "numeric" }),
    };
  });
  return {
    groups: calendarParts(dates, scale, locale, "month"),
    ticks: ticks.map(clearOfToday),
  };
}

/** Days in a row with the same reason, as one span. */
export interface MarkedSpan {
  first: number;
  last: number;
  label: string;
}

/** The marked days in the scale, in order, with days that follow each other joined. */
export function markedSpans(
  marks: readonly DayMark[] | undefined,
  { first, last }: DateScale,
): MarkedSpan[] {
  const spans: MarkedSpan[] = [];
  const days = (marks ?? [])
    .flatMap(({ date, label }) => {
      const day = readDay(date);
      return day === null || day < first || day > last ? [] : [{ day, label }];
    })
    .sort((left, right) => left.day - right.day);
  for (const { day, label } of days) {
    const previous = spans.at(-1);
    if (previous?.label === label && day <= previous.last + 1) previous.last = day;
    else spans.push({ first: day, last: day, label });
  }
  return spans;
}
