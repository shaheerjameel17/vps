// Dates and shares as people read them. A date is text, "2026-12-14", and has no time zone.
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const options = { day: "numeric", month: "short", timeZone: "UTC" } as const;
const shortFormat = new Intl.DateTimeFormat("en-GB", options);
const longFormat = new Intl.DateTimeFormat("en-GB", { ...options, year: "numeric" });

/** "14 Dec 2026" */
export const dayText = (day: string) => longFormat.format(at(day));
/** "14 Dec" */
export const shortDay = (day: string) => shortFormat.format(at(day));
/** "14–18 Dec 2026" */
export const daysText = (start: string, end: string) =>
  start === end ? dayText(start) : longFormat.formatRange(at(start), at(end));

export const shiftDay = (day: string, days: number) =>
  new Date(at(day).getTime() + days * 86_400_000).toISOString().slice(0, 10);

/** Today on this computer, to start a calendar at. What counts as today comes from the server. */
export function todayHere(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

/** Hundredths of a percent: 5000 is "50%". */
export const percentText = (value: number) => `${value / 100}%`;
