// The shared contrast module itself (PLT-42; ENG-006 §3.2, §8).
import { describe, expect, it } from "vitest";
import {
  contrastPairs,
  contrastRatio,
  exemptContrastPairs,
  luminance,
} from "../src/contrast";
import { tokenNames } from "../src/index";

const ids = (pairs: readonly { foreground: string; background: string }[]) =>
  pairs.map((p) => `${p.foreground} on ${p.background}`);

describe("PLT-42 contrast module", () => {
  it("gives 21:1 for black and white and 1:1 for a colour on itself", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 10);
    expect(contrastRatio("#2344B8", "#2344B8")).toBe(1);
  });

  it("does not depend on the order or the letter case", () => {
    expect(contrastRatio("#ffffff", "#2344b8")).toBe(contrastRatio("#2344B8", "#FFFFFF"));
  });

  it("weights green above red above blue", () => {
    expect(luminance("#00FF00")).toBeGreaterThan(luminance("#FF0000"));
    expect(luminance("#FF0000")).toBeGreaterThan(luminance("#0000FF"));
  });

  it.each(["", "#FFF", "rgb(11 21 48 / 32%)", "var(--color-bg-surface)"])(
    "refuses %j, which is not an opaque hex colour",
    (value) => {
      expect(() => contrastRatio(value, "#FFFFFF")).toThrow("opaque colour");
    },
  );

  it("lists each pair once and names real tokens", () => {
    const all = [...contrastPairs, ...exemptContrastPairs];
    expect(new Set(ids(all)).size).toBe(all.length);
    const names: readonly string[] = tokenNames;
    for (const { foreground, background } of all) {
      expect(names).toContain(`color.${foreground}`);
      expect(names).toContain(`color.${background}`);
    }
  });

  it("asks 4.5:1 or 3:1 and keeps the §8 pair count, plus ten avatar colours (§22.4)", () => {
    expect(contrastPairs).toHaveLength(28 + 20);
    expect(contrastPairs.filter((p) => p.minimum === 3)).toHaveLength(6 + 10);
    expect(contrastPairs.filter((p) => p.minimum === 4.5)).toHaveLength(22 + 10);
  });

  it("exempts only text.disabled (§3.2)", () => {
    expect(exemptContrastPairs.every((p) => p.foreground === "text.disabled")).toBe(true);
    expect(contrastPairs.some((p) => p.foreground === "text.disabled")).toBe(false);
  });
});
