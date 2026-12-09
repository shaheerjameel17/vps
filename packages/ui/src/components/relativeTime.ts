// Relative time for the Inbox item (Linear ENG-006 §6; PLT-70). Intl only, no library. The
// caller passes `now`, so a test or a docs page is deterministic, as DateChip does with `today`.

/** An instant: a `Date`, epoch milliseconds, or an ISO 8601 string. */
export type Instant = Date | number | string;

const toDate = (instant: Instant): Date =>
  instant instanceof Date ? instant : new Date(instant);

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
 * moment seen at 09:00 is "yesterday".
 */
export function formatRelativeTime(
  time: Instant,
  { now = new Date(), locale = "en-GB", style = "narrow" }: RelativeTimeOptions = {},
): string {
  const then = toDate(time);
  const current = toDate(now);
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
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(toDate(time));
}
