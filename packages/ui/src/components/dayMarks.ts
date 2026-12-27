// Days with something to say (Linear ENG-006 §23.2; PLT-150, PLT-140, PLT-128): a holiday, a
// day of leave, a day over capacity. The app says which days and why; components only show it.
import type { BusinessDate, DayMark } from "../types";
import { noDateText, readDay } from "./businessDate";

const dayMilliseconds = 86_400_000;
const daysInWeek = 7;
/** 1 January 1970 was a Thursday, so a day number is that many days on from a Monday. */
const epochWeekday = 3;

/** 0 for Monday to 6 for Sunday: the business week starts on Monday in every locale (§20.1). */
export const weekdayOf = (day: number): number =>
  (((day + epochWeekday) % daysInWeek) + daysInWeek) % daysInWeek;

/** A day number written with Intl, as the calendar day it is in every time zone. */
export function formatDayNumber(
  day: number,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    new Date(day * dayMilliseconds),
  );
}

/** "Fri 25 Dec", or "No date". */
export function formatWeekdayDate(date: BusinessDate, locale: string): string {
  const day = readDay(date);
  if (day === null) return noDateText;
  return formatDayNumber(day, locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** "Fri 25 Dec: Public holiday". */
export const dayMarkText = ({ date, label }: DayMark, locale: string): string =>
  `${formatWeekdayDate(date, locale)}: ${label}`;
