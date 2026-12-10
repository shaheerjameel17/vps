import { parseBusinessDate, type BusinessDate } from "@vps/ui";

/** A fictional day written in the docs or a test. A typo fails loudly. */
export function day(value: string): BusinessDate {
  const date = parseBusinessDate(value);
  if (date === null) throw new Error(`Not a day: ${value}`);
  return date;
}

/** Docs fix today, so the tones on a page do not change with the day it is opened. */
export const docsToday = day("2026-12-09");

/** The moment relative times are measured from, on `docsToday`. */
export const docsNow = new Date(2026, 11, 9, 14, 0);
