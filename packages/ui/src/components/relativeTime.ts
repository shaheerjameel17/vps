// Relative time for the Inbox item (Linear ENG-006 §6; PLT-70). Intl only, no library. The
// caller passes `now`, so a test or a docs page is deterministic, as DateChip does with `today`.
// Nothing here throws: a time that cannot be read is "No date" (ENG-006 §19.7; PLT-86).
import type { Instant } from "../types";
import { noDateText, parseBusinessDate, warnInvalidDate } from "./businessDate";

/** An ISO 8601 time with its zone. A day alone, or a time without a zone, is no instant. */
const isoInstant =
  /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]([01]\d|2[0-3]):?[0-5]\d)$/;

/** The moment, or `null` with the warning for a value that is not one. Never throws. */
export function readInstant(instant: unknown): Date | null {
  let date: Date | null = null;
  if (instant instanceof Date) date = instant;
  else if (typeof instant === "number") date = new Date(instant);
  else if (typeof instant === "string") {
    const day = isoInstant.exec(instant)?.[1];
    if (parseBusinessDate(day) !== null) date = new Date(instant);
  }
  if (date && !Number.isNaN(date.getTime())) return date;
  warnInvalidDate("time", instant);
  return null;
}

const minuteMilliseconds = 60_000;
const hourMilliseconds = 60 * minuteMilliseconds;

/** Whole calendar days from `earlier` to `later`, in the viewer's zone (DST-safe). */
function calendarDaysBetween(earlier: Date, later: Date): number {
  const day = (date: Date) =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  return day(later) - day(earlier);
}

export const justNowText = "Just now";

export type RelativeTimeStyle = "long" | "narrow";

export interface RelativeTimeOptions {
  /** The moment to measure from. Defaults to the current time; tests and docs pass it. */
  now?: Instant;
  locale?: string;
  /** `narrow` is for the row ("5m ago"); `long` is for the accessible name ("5 minutes ago"). */
  style?: RelativeTimeStyle;
}

/**
 * How long ago something happened:
 *  - under a minute: "Just now" (also for a time a little in the future, from clock skew);
 *  - under an hour: minutes;
 *  - the same calendar day: hours;
 *  - the day before: "yesterday";
 *  - anything older: a date, "8 Dec", with the year when it is not this year.
 * Days are the viewer's calendar days, so 23:30 seen at 01:00 is "1 hour ago", and the same
 * moment seen at 09:00 is "yesterday". A bad `time` is "No date"; a bad `now` is the
 * current time.
 */
export function formatRelativeTime(
  time: Instant,
  { now = new Date(), locale = "en-GB", style = "narrow" }: RelativeTimeOptions = {},
): string {
  const then = readInstant(time);
  if (!then) return noDateText;
  const current = readInstant(now) ?? new Date();
  const elapsed = current.getTime() - then.getTime();
  if (elapsed < minuteMilliseconds) return justNowText;
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style });
  if (elapsed < hourMilliseconds) {
    return formatter.format(-Math.floor(elapsed / minuteMilliseconds), "minute");
  }
  const days = calendarDaysBetween(then, current);
  if (days <= 0) {
    return formatter.format(-Math.floor(elapsed / hourMilliseconds), "hour");
  }
  if (days === 1) return formatter.format(-1, "day");
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: then.getFullYear() === current.getFullYear() ? undefined : "numeric",
  }).format(then);
}

/** The whole moment as text, for the `title` of the time: "8 Dec 2026, 14:05". */
export function formatFullTime(time: Instant, locale = "en-GB"): string {
  const moment = readInstant(time);
  if (!moment) return noDateText;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(moment);
}
