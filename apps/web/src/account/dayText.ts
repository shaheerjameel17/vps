const format = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** "Mon, 30 Nov, 14:05" in the person's own time zone (ENG-006 §9). */
export const dayText = (instant: string) => format.format(new Date(instant));
