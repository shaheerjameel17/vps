// WCAG 2.2 contrast on the generated values, both themes (ENG-006 §8).
// `color/text/disabled` is exempt (§3.2: inactive controls only).
import { describe, expect, it } from "vitest";
import { contrastPairs, contrastRatio, luminance } from "../src/contrast";
import { resolvedThemes } from "../src/tokens/generated/resolved";
import { themes, type Theme } from "../scripts/tokens-lib.ts";

/**
 * Pairs that fail with the founder-approved values. Changing a value needs a founder
 * decision (PLT-39), so a failing pair is listed here, never fixed silently.
 * Format: "<theme> <foreground> on <background>".
 */
const knownExceptions: string[] = [];

function ratio(theme: Theme, foreground: string, background: string): number {
  const values: Record<string, string> = resolvedThemes[theme];
  return contrastRatio(
    values[`color.${foreground}`] ?? "",
    values[`color.${background}`] ?? "",
  );
}

const results = themes.flatMap((theme) =>
  contrastPairs.map(({ foreground, background, minimum }) => ({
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
