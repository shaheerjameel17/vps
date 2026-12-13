// How a duration reads and parses (Linear ENG-006 §19.6, DOM-006, DOM-008; PLT-86, PLT-97).
// "2 h 30 m" in prose and in accessible text, `2:30` in a grid. Values are integer minutes.

/** Formatting style for durations: `"prose"` (`"2 h 30 m"`) or `"grid"` (`"2:30"`). */
export type DurationStyle = "prose" | "grid";

/** Upper bound for parsed durations (10,000 hours in minutes) to reject overflow values. */
export const MAX_DURATION_MINUTES = 600_000;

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

const colonPattern = /^(\d+):([0-5]\d)$/;
const hoursMinutesPattern = /^(\d+)\s*h\s*(\d+)\s*m$/i;
const hoursOnlyPattern = /^(\d+(?:\.\d+)?|\.\d+)\s*h$/i;
const minutesOnlyPattern = /^(\d+(?:\.\d+)?|\.\d+)\s*m$/i;
const bareDecimalHoursPattern = /^(\d+(?:\.\d+)?|\.\d+)$/;

function validMinutes(total: number): number | null {
  if (!Number.isFinite(total) || total < 0) return null;
  const rounded = Math.round(total);
  if (!Number.isSafeInteger(rounded) || rounded > MAX_DURATION_MINUTES) return null;
  return rounded;
}

/**
 * Parse a user-entered duration into integer minutes, or `null` when empty, negative,
 * ambiguous, or out of range. Bare numbers (such as `1.5`) are interpreted as hours.
 */
export function parseDuration(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("-") || trimmed.startsWith("+")) return null;

  const colon = colonPattern.exec(trimmed);
  if (colon) {
    return validMinutes(Number(colon[1]) * 60 + Number(colon[2]));
  }

  const hm = hoursMinutesPattern.exec(trimmed);
  if (hm) {
    return validMinutes(Number(hm[1]) * 60 + Number(hm[2]));
  }

  const hoursOnly = hoursOnlyPattern.exec(trimmed);
  if (hoursOnly) {
    return validMinutes(Number(hoursOnly[1]) * 60);
  }

  const minutesOnly = minutesOnlyPattern.exec(trimmed);
  if (minutesOnly) {
    return validMinutes(Number(minutesOnly[1]));
  }

  const bare = bareDecimalHoursPattern.exec(trimmed);
  if (bare) {
    return validMinutes(Number(bare[1]) * 60);
  }

  return null;
}
