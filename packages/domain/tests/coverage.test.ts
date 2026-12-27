import { describe, expect, it } from "vitest";
import {
  capacitySeries,
  dailyLoad,
  needCoverage,
  standardCalendar,
  type Effort,
} from "../src/index";
import { capacityOf, fiveDays, week } from "./support";

const standard = capacitySeries(
  standardCalendar({ minutes: fiveDays, closures: [] }),
  week.startDate,
  week.endDate,
);
const half = dailyLoad({ ...week, mode: "percent", value: 5000 }, capacityOf());
const cover = (need: Pick<Effort, "mode" | "value">, probability = 100) =>
  needCoverage({ need: { ...week, ...need }, standard, probability, loads: [half] });

describe("DOM-007 §5 staffing needs", () => {
  it("DOM-007-S4 half a person on a full week leaves 1,680 minutes unfilled", () => {
    const coverage = cover({ mode: "percent", value: 10_000 });
    expect(coverage).toMatchObject({ demand: 2400, covered: 720, unfilled: 1680 });
    expect(coverage.days.map(({ unfilled }) => unfilled)).toEqual([
      240, 240, 480, 240, 480, 0, 0,
    ]);
  });

  it("a day with too much help does not fill another day", () => {
    const coverage = cover({ mode: "minutes_per_day", value: 120 }, 60);
    expect(coverage.unfilled).toBe(240);
    expect(coverage.weightedUnfilled).toBe(144);
  });

  it("help outside the dates of the need does not count", () => {
    const coverage = needCoverage({
      need: { ...week, endDate: "2026-11-02", mode: "percent", value: 10_000 },
      standard,
      probability: 100,
      loads: [half],
    });
    expect(coverage).toMatchObject({ demand: 480, covered: 240, unfilled: 240 });
  });
});
