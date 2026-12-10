import { parseBusinessDate, type BusinessDate } from "@vps/ui";

/** A fictional day written in the docs or a test. A typo fails loudly. */
export function day(value: string): BusinessDate {
  const date = parseBusinessDate(value);
  if (date === null) throw new Error(`Not a day: ${value}`);
  return date;
}
