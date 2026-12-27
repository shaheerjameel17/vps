// Unit tests for the bundle size budget comparison logic (Linear PLT-89 B1, ADR-013 §4).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compareSizes, formatDelta, formatKilobytes } from "../scripts/size-limit.mjs";

const baseLimits = {
  "Whole package, JS": { min: 772_000, gzip: 180_000, budgetGzip: 199_000 },
  "Button only, JS": { min: 68_000, gzip: 18_000, budgetGzip: 20_000 },
  "styles.css": { min: 117_000, gzip: 15_000, budgetGzip: 17_000 },
};

describe("PLT-89 B1 size budget comparison", () => {
  it("passes when every entry is within budget and formats the change column", () => {
    const result = compareSizes(
      [
        { name: "Whole package, JS", min: 772_000, gzip: 180_000 },
        { name: "Button only, JS", min: 69_000, gzip: 18_500 },
        { name: "styles.css", min: 116_500, gzip: 14_700 },
      ],
      baseLimits,
    );
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.table).toContain(
      "| Whole package, JS | 772.0 kB | 180.0 kB | 0.0 kB | 199.0 kB | ok |",
    );
    expect(result.table).toContain(
      "| Button only, JS | 69.0 kB | 18.5 kB | +0.5 kB | 20.0 kB | ok |",
    );
    expect(result.table).toContain(
      "| styles.css | 116.5 kB | 14.7 kB | -0.3 kB | 17.0 kB | ok |",
    );
  });

  it("fails with a clear message when any entry exceeds its gzip budget", () => {
    const result = compareSizes(
      [
        { name: "Whole package, JS", min: 772_000, gzip: 205_000 },
        { name: "Button only, JS", min: 68_000, gzip: 18_000 },
        { name: "styles.css", min: 117_000, gzip: 15_000 },
      ],
      baseLimits,
    );
    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("Whole package, JS");
    expect(result.errors[0]).toContain("exceeds budget");
    expect(result.table).toContain("| OVER BUDGET |");
  });

  it("fails when a measured entry is missing from size-limit.json", () => {
    const result = compareSizes(
      [
        { name: "Whole package, JS", min: 772_000, gzip: 180_000 },
        { name: "Button only, JS", min: 68_000, gzip: 18_000 },
        { name: "styles.css", min: 117_000, gzip: 15_000 },
        { name: "New entry, JS", min: 10_000, gzip: 3_000 },
      ],
      baseLimits,
    );
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain(
      'Missing size-limit.json entry for "New entry, JS"',
    );
    expect(result.table).toContain("| MISSING |");
  });

  it("fails when a configured entry in size-limit.json is not measured", () => {
    const result = compareSizes(
      [
        { name: "Whole package, JS", min: 772_000, gzip: 180_000 },
        { name: "Button only, JS", min: 68_000, gzip: 18_000 },
      ],
      baseLimits,
    );
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain('Entry "styles.css" is listed in size-limit.json');
  });

  it("formats kilobytes and signed deltas", () => {
    expect(formatKilobytes(15_200)).toBe("15.2 kB");
    expect(formatDelta(0)).toBe("0.0 kB");
    expect(formatDelta(1_250)).toBe("+1.3 kB");
    expect(formatDelta(-420)).toBe("-0.4 kB");
  });
});

describe("PLT-113 the committed baseline", () => {
  const limits = JSON.parse(
    readFileSync(join(import.meta.dirname, "../size-limit.json"), "utf8"),
  ) as Record<string, { min: number; gzip: number; budgetGzip: number }>;

  it("has the screens and the heavy components", () => {
    expect(Object.keys(limits)).toEqual(
      expect.arrayContaining([
        "Form screen, JS",
        "List screen, JS",
        "Combobox, JS",
        "FormDialog, JS",
        "PageTitle, JS",
        "DatePicker, JS",
        "PlannerGrid, JS",
        "Table, JS",
      ]),
    );
  });

  it("leaves every entry some room, but less than a fifth", () => {
    for (const [name, { gzip, budgetGzip }] of Object.entries(limits)) {
      expect(budgetGzip, name).toBeGreaterThan(gzip);
      expect(budgetGzip, name).toBeLessThan(gzip * 1.2);
    }
  });
});
