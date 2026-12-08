// WCAG 2.2 contrast on the generated values, both themes (ENG-006 §8).
// `color/text/disabled` is exempt (§3.2: inactive controls only).
import { describe, expect, it } from "vitest";
import { resolvedThemes } from "../src/index";
import { themes, type Theme } from "../scripts/tokens-lib.ts";

type Pair = [foreground: string, background: string, minimum: number];

const surfaces = ["surface", "subtle", "canvas"];
const pairs: Pair[] = [
  ...["primary", "secondary", "muted"].flatMap((text) =>
    surfaces.map((bg): Pair => [`text.${text}`, `bg.${bg}`, 4.5]),
  ),
  ["text.muted", "bg.selected", 4.5],
  ["text.muted", "bg.pressed", 4.5],
  ["text.link", "bg.surface", 4.5],
  ["accent.on", "accent.default", 4.5],
  ...["neutral", "info", "success", "attention", "warning", "danger"].map(
    (status): Pair => [`status.${status}.text`, `status.${status}.bg`, 4.5],
  ),
  ...["border.field", "focus.ring"].flatMap((mark) =>
    surfaces.map((bg): Pair => [mark, `bg.${bg}`, 3]),
  ),
];

/**
 * Pairs that fail with the founder-approved values. Changing a value needs a founder
 * decision (PLT-39), so a failing pair is listed here, never fixed silently.
 * Format: "<theme> <foreground> on <background>".
 */
const knownExceptions: string[] = [];

function luminance(hex: string): number {
  const match = /^#([0-9A-F]{6})$/i.exec(hex);
  if (!match) throw new Error(`Contrast needs an opaque colour, got "${hex}"`);
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((start) => {
    const channel = Number.parseInt((match[1] ?? "").slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(theme: Theme, foreground: string, background: string): number {
  const values: Record<string, string> = resolvedThemes[theme];
  const [light = 0, dark = 0] = [foreground, background]
    .map((name) => luminance(values[`color.${name}`] ?? ""))
    .sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const results = themes.flatMap((theme) =>
  pairs.map(([foreground, background, minimum]) => ({
    id: `${theme} ${foreground} on ${background}`,
    minimum,
    ratio: ratio(theme, foreground, background),
  })),
);

describe("ENG-006 §8 contrast", () => {
  it("computes the reference ratios", () => {
    expect(luminance("#FFFFFF")).toBeCloseTo(1, 5);
    expect(luminance("#000000")).toBe(0);
    // ENG-006 §3.2 states these for light.
    expect(ratio("light", "text.muted", "bg.surface")).toBeCloseTo(5.69, 2);
    expect(ratio("light", "border.field", "bg.canvas")).toBeCloseTo(3.11, 2);
  });

  it.each(results)("$id is at least $minimum:1", ({ id, minimum, ratio: actual }) => {
    if (knownExceptions.includes(id)) {
      // Remove the entry once the pair passes.
      expect(actual).toBeLessThan(minimum);
    } else {
      expect(actual).toBeGreaterThanOrEqual(minimum);
    }
  });

  it("lists no exception for a pair that is not tested", () => {
    const ids = results.map((result) => result.id);
    expect(knownExceptions.filter((id) => !ids.includes(id))).toEqual([]);
  });

  // The PR and the Completion Report quote this table.
  it("prints every ratio", () => {
    console.log(
      results
        .map(
          (r) =>
            `| ${r.id} | ${r.ratio.toFixed(2)} | ${r.minimum} | ${r.ratio >= r.minimum ? "pass" : "FAIL"} |`,
        )
        .join("\n"),
    );
  });
});
