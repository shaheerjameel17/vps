// How a duration reads (Linear ENG-006 §19.6; PLT-86): "2 h 30 m" in prose and in accessible
// text, `2:30` in a grid. The input is whole minutes (DOM-008).

export type DurationStyle = "prose" | "grid";

/** "2 h 30 m", "45 m" or "6 h"; as a grid value "2:30", "0:45" or "6:00". */
export function formatDuration(minutes: number, style: DurationStyle = "prose"): string {
  if (!Number.isFinite(minutes)) return "—";
  const whole = Math.round(Math.abs(minutes));
  const sign = minutes < 0 && whole > 0 ? "−" : "";
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (style === "grid") return `${sign}${hours}:${String(rest).padStart(2, "0")}`;
  if (hours === 0) return `${sign}${rest} m`;
  return rest === 0 ? `${sign}${hours} h` : `${sign}${hours} h ${rest} m`;
}
