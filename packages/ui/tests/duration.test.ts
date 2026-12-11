// Pure duration parser unit tests (Linear PLT-97, ENG-006 §19.6, DOM-006, DOM-008).
import { describe, expect, it } from "vitest";
import {
  formatDuration,
  MAX_DURATION_MINUTES,
  parseDuration,
} from "../src/components/duration";

describe("PLT-97 parseDuration", () => {
  it.each([
    { input: "1:30", expected: 90, kind: "h:mm" },
    { input: "0:45", expected: 45, kind: "h:mm" },
    { input: "0:00", expected: 0, kind: "h:mm zero" },
    { input: "12:05", expected: 725, kind: "h:mm two-digit hour" },
    { input: "1.5", expected: 90, kind: "decimal hours" },
    { input: "0.25", expected: 15, kind: "fractional hours" },
    { input: ".5", expected: 30, kind: "leading-dot hours" },
    { input: "2", expected: 120, kind: "integer hours" },
    { input: "0", expected: 0, kind: "zero hours" },
    { input: "90m", expected: 90, kind: "minutes" },
    { input: "90 m", expected: 90, kind: "minutes with space" },
    { input: "0m", expected: 0, kind: "zero minutes" },
    { input: "2h", expected: 120, kind: "hours with unit" },
    { input: "1.5h", expected: 90, kind: "decimal hours with unit" },
    { input: "1h 30m", expected: 90, kind: "hours and minutes" },
    { input: "1h30m", expected: 90, kind: "compact hours and minutes" },
    { input: "  1H 30M  ", expected: 90, kind: "trimmed uppercase" },
  ])("parses valid $kind ($input) to $expected minutes", ({ input, expected }) => {
    expect(parseDuration(input)).toBe(expected);
  });

  it.each([
    { input: "", reason: "empty string" },
    { input: "   ", reason: "whitespace only" },
    { input: "1:5", reason: "single-digit minutes in colon form (ambiguous)" },
    { input: "1:60", reason: "minutes >= 60 in colon form" },
    { input: "1:30:00", reason: "seconds included" },
    { input: "1h 30", reason: "missing unit on minutes" },
    { input: "30m 1h", reason: "reversed units" },
    { input: "1.2.3", reason: "multiple decimals" },
    { input: "1d", reason: "unsupported day unit" },
    { input: "abc", reason: "non-numeric text" },
    { input: "h", reason: "unit without number" },
    { input: "-90m", reason: "negative minutes" },
    { input: "-1:30", reason: "negative colon" },
    { input: "-1.5", reason: "negative decimal hours" },
    { input: "+1:30", reason: "explicit plus sign" },
    { input: "99999999h", reason: "too large (exceeds max)" },
    { input: `${MAX_DURATION_MINUTES + 1}m`, reason: "one minute above max" },
    { input: "1e10", reason: "scientific notation / non-matching" },
  ])("rejects $reason ($input) as null", ({ input }) => {
    expect(parseDuration(input)).toBeNull();
  });

  it("round-trips formatted prose and grid values back to integer minutes", () => {
    for (const minutes of [0, 15, 45, 60, 90, 120, 480]) {
      expect(parseDuration(formatDuration(minutes, "prose"))).toBe(minutes);
      expect(parseDuration(formatDuration(minutes, "grid"))).toBe(minutes);
    }
  });
});
