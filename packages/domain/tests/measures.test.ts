import { describe, expect, it } from "vitest";
import {
  capacitySeries,
  conflictsIn,
  dailyMeasures,
  projectCategory,
  tentativeOverloadIn,
  utilization,
  type AllocatedWork,
} from "../src/index";
import { allocated, calendar, capacityOf, fiveDays, sum, week } from "./support";

const measure = (work: AllocatedWork[], capacity = capacityOf()) =>
  dailyMeasures({ ...week, capacity, work });
const two = [allocated(), allocated({ status: "confirmed" })];

describe("DOM-007 §5 daily measures", () => {
  it("DOM-003 §3 puts every project status in one category", () => {
    expect(projectCategory("tentative")).toBe("pipeline");
    expect((["confirmed", "active", "on_hold"] as const).map(projectCategory)).toEqual(
      Array(3).fill("committed"),
    );
    expect((["completed", "cancelled"] as const).map(projectCategory)).toEqual(
      Array(2).fill("closed"),
    );
  });

  it("DOM-007-S1 two halves fill the week without a conflict", () => {
    const days = measure(two);
    expect(sum(days.map(({ committed }) => committed))).toBe(1440);
    expect(days.every(({ availability }) => availability === 0)).toBe(true);
    expect(conflictsIn(days)).toEqual([]);
  });

  it("DOM-007-S2 240 more a day overbook Monday, Tuesday and Thursday by 240 each", () => {
    const days = measure([...two, allocated({ mode: "minutes_per_day", value: 240 })]);
    expect(conflictsIn(days)).toEqual(
      ["2026-11-02", "2026-11-03", "2026-11-05"].map((date) => ({
        date,
        capacity: 480,
        committed: 720,
        excess: 240,
      })),
    );
    expect(sum(days.map(({ overallocation }) => overallocation))).toBe(720);
  });

  it("DOM-007-S3 a quarter on a 50% project is 360 tentative and 180 weighted", () => {
    const days = measure([
      allocated({ status: "tentative", probability: 50, value: 2500 }),
    ]);
    expect(sum(days.map(({ tentative }) => tentative))).toBe(360);
    expect(sum(days.map(({ weightedTentative }) => weightedTentative))).toBe(180);
    expect(days.map(({ expectedBench }) => expectedBench)).toEqual([
      420, 420, 0, 420, 0, 0, 0,
    ]);
    expect(sum(days.map(({ free }) => free))).toBe(1440);
  });

  it("DOM-007 §7 tentative work over capacity warns and is never a conflict", () => {
    const days = measure([...two, allocated({ status: "tentative", probability: 90 })]);
    expect(conflictsIn(days)).toEqual([]);
    expect(tentativeOverloadIn(days)).toEqual(["2026-11-02", "2026-11-03", "2026-11-05"]);
  });

  it("closed projects take no time", () => {
    const days = measure([
      allocated({ status: "completed" }),
      allocated({ status: "cancelled" }),
    ]);
    expect(sum(days.map(({ committed, tentative }) => committed + tentative))).toBe(0);
  });

  it("a week with one overbooked day keeps the free time of the others", () => {
    const days = measure([
      allocated({ mode: "minutes_per_day", value: 960, endDate: "2026-11-02" }),
    ]);
    expect(sum(days.map(({ expectedBench }) => expectedBench))).toBe(960);
  });
});

describe("DOM-007 §6 utilization", () => {
  it("DOM-007-S6 is 50%, and undefined without capacity", () => {
    expect(utilization(measure([allocated()]))).toEqual({
      planned: 0.5,
      plannedBillable: 0.5,
      forecast: 0.5,
    });
    const away = capacityOf({
      timeOff: [{ ...week, minutesPerDay: null, status: "approved" }],
    });
    expect(utilization(measure([allocated()], away))).toEqual({
      planned: null,
      plannedBillable: null,
      forecast: null,
    });
  });

  it("DOM-007-S7 of a team divides the sums: 81.25%, not 75%", () => {
    const other = capacitySeries(
      calendar({
        patterns: [{ effectiveFrom: "2026-01-01", minutes: fiveDays }],
        holidays: [],
      }),
      week.startDate,
      week.endDate,
    );
    const team = [
      ...measure([allocated()]),
      ...measure([allocated({ value: 10_000 })], other),
    ];
    expect(utilization(team).planned).toBe(0.8125);
  });

  it("counts internal work as planned but not as billable, and tentative work by its chance", () => {
    const days = measure([
      allocated({ isBillable: false }),
      allocated({ status: "tentative", probability: 50 }),
    ]);
    expect(utilization(days)).toEqual({
      planned: 0.5,
      plannedBillable: 0,
      forecast: 0.75,
    });
  });
});
