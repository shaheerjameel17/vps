// Business dates (DOM-006 §2): calendar labels, never moments. They are compared as text.

/** "2026-11-04". Every function here refuses anything else. */
export type BusinessDate = string;
/** Durations are whole minutes everywhere. */
export type Minutes = number;
export type DailyMinutes = Record<BusinessDate, Minutes>;

const dayInMilliseconds = 86_400_000;

function toDayNumber(date: BusinessDate): number {
  const milliseconds = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? Date.parse(`${date}T00:00:00Z`)
    : Number.NaN;
  // Date.parse accepts "2026-02-30" in some engines and moves it into March.
  if (Number.isNaN(milliseconds) || toLabel(milliseconds) !== date) {
    throw new RangeError("Not a business date.");
  }
  return milliseconds / dayInMilliseconds;
}

const toLabel = (milliseconds: number) =>
  new Date(milliseconds).toISOString().slice(0, 10);
const fromDayNumber = (day: number) => toLabel(day * dayInMilliseconds);

export function addDays(date: BusinessDate, days: number): BusinessDate {
  return fromDayNumber(toDayNumber(date) + days);
}

/** 0 for the same date, 1 for the next one. */
export function daysBetween(from: BusinessDate, to: BusinessDate): number {
  return toDayNumber(to) - toDayNumber(from);
}

/** Every date of the range, both ends included. Empty when the end is before the start. */
export function eachDate(startDate: BusinessDate, endDate: BusinessDate): BusinessDate[] {
  const last = toDayNumber(endDate);
  const dates: BusinessDate[] = [];
  // Every planner window comes through here, for each person and allocation. A month at a
  // time, because inside a month only the last two digits change.
  for (let day = toDayNumber(startDate); day <= last;) {
    const label = fromDayNumber(day);
    const month = label.slice(0, 8);
    const first = Number(label.slice(8));
    const end = Math.min(daysInMonth(day), first + last - day);
    for (let date = first; date <= end; date += 1) {
      dates.push(month + (date < 10 ? `0${date}` : String(date)));
    }
    day += end - first + 1;
  }
  return dates;
}

function daysInMonth(day: number): number {
  const date = new Date(day * dayInMilliseconds);
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return date.getUTCDate();
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayOf(date: BusinessDate): number {
  // Day 0, 1 January 1970, was a Thursday.
  return (((toDayNumber(date) + 3) % 7) + 7) % 7;
}

/** The first day of the date's week (DOM-006 §7). */
export function weekStartOf(date: BusinessDate, firstWeekday = 0): BusinessDate {
  return addDays(date, -((weekdayOf(date) - firstWeekday + 7) % 7));
}

/** The date that a moment has in a time zone: "today", when the moment is now. */
export function dateIn(timeZone: string, moment: Date): BusinessDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(moment);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${read("year")}-${read("month")}-${read("day")}`;
}

/** DOM-006 §5. "today" is the date in the time zone that the due date belongs to. */
export function isOverdue(dueDate: BusinessDate | null, today: BusinessDate): boolean {
  return dueDate !== null && today > dueDate;
}
