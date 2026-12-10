// Business dates (Linear ENG-006 §19.7; PLT-86): a day on the calendar as `YYYY-MM-DD`, with
// no time and no zone. Parsing happens at the edge, and nothing here throws: a value that is
// not a day shows as "No date" and is reported once, in development only.
import type { BusinessDate } from "../types";

// Replaced by the consumer's bundler. Without one there is no `process`, and no warning.
declare const process: { env: { NODE_ENV?: string } };

/** What a component shows in place of a date it cannot read. */
export const noDateText = "No date";

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const dayMilliseconds = 86_400_000;

/** The day number of a `YYYY-MM-DD` day, so two days subtract to whole days. */
function dayOf(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = datePattern.exec(value);
  if (!match) return null;
  const [year = 0, month = 0, day = 0] = match.slice(1).map(Number);
  // Not `Date.UTC`, which moves a year below 100 into the twentieth century.
  const real = new Date(0);
  real.setUTCFullYear(year, month - 1, day);
  if (real.getUTCMonth() !== month - 1 || real.getUTCDate() !== day) return null;
  return real.getTime() / dayMilliseconds;
}

/** The value as a business date, or `null` if it is not a day on the calendar. */
export function parseBusinessDate(value: unknown): BusinessDate | null {
  return dayOf(value) === null ? null : (value as BusinessDate);
}

function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}

const reported = new Set<string>();

/**
 * One warning for each bad value, however often it renders and however many parts of a
 * component read it. The value itself is not written: it may be anything a server sent.
 */
export function warnInvalidDate(kind: "date" | "time", value: unknown): void {
  if (!isDevelopment()) return;
  // Only text and numbers are told apart: turning an object into text can itself throw.
  const text = typeof value === "string" || typeof value === "number" ? value : "";
  const key = `${kind}:${typeof value}:${text}`;
  if (reported.has(key)) return;
  reported.add(key);
  const type = value === null ? "null" : typeof value;
  const expected = kind === "date" ? "a YYYY-MM-DD day" : "a Date or a time with a zone";
  console.warn(
    `@vps/ui: an invalid ${kind} (${type}), expected ${expected}. Showing "${noDateText}".`,
  );
}

/** The day number of a business date, or `null` with the warning. */
export function readDay(value: unknown): number | null {
  const day = dayOf(value);
  if (day === null) warnInvalidDate("date", value);
  return day;
}

/** Today on the user's calendar, as a business date. */
export function currentDate(now: Date = new Date()): BusinessDate {
  const pad = (value: number) => String(value).padStart(2, "0");
  const year = String(now.getFullYear()).padStart(4, "0");
  return `${year}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` as BusinessDate;
}
