import { describe, expect, it } from "vitest";
import {
  convertEffort,
  dailyLoad,
  endingOn,
  hasCapacity,
  within,
  type Effort,
} from "../src/index";
import { capacityOf, fiveDays, sum, week } from "./support";

const effort = (mode: Effort["mode"], value: number): Effort => ({
  ...week,
  mode,
  value,
});
const minutes = (work: Effort, capacity = capacityOf()) =>
  Object.values(dailyLoad(work, capacity)).slice(0, 4);

describe("DOM-007 §4 daily allocated minutes", () => {
  it("DOM-006-T2 50% follows the capacity of each day: 720", () => {
    expect(minutes(effort("percent", 5000))).toEqual([240, 240, 0, 240]);
  });

  it("rounds half a minute up", () => {
    const capacity = capacityOf({ holidays: [{ date: "2026-11-02", minutesOff: 479 }] });
    expect(minutes(effort("percent", 5000), capacity)[0]).toBe(1);
  });

  it("DOM-006-T3 240 minutes a day apply only on days with capacity: 720", () => {
    expect(minutes(effort("minutes_per_day", 240))).toEqual([240, 240, 0, 240]);
  });

  it("minutes a day are not reduced by a short day", () => {
    const capacity = capacityOf({ holidays: [{ date: "2026-11-02", minutesOff: 360 }] });
    expect(minutes(effort("minutes_per_day", 240), capacity)[0]).toBe(240);
  });

  it("DOM-006-T4 960 minutes in total become 320 on each working day", () => {
    expect(minutes(effort("total_minutes", 960))).toEqual([320, 320, 0, 320]);
  });

  it("DOM-007-S8 1,000 minutes in total: the later date takes the odd minute", () => {
    expect(minutes(effort("total_minutes", 1000))).toEqual([333, 333, 0, 334]);
  });

  it("a range without capacity holds nothing, which the command refuses", () => {
    const work = { ...effort("total_minutes", 600), startDate: "2026-11-06" };
    expect(sum(Object.values(dailyLoad(work, capacityOf())))).toBe(0);
    expect(hasCapacity(work, capacityOf())).toBe(false);
    expect(hasCapacity(effort("total_minutes", 600), capacityOf())).toBe(true);
  });

  it("refuses a capacity that does not cover the range, instead of spreading it wrongly", () => {
    const work = { ...effort("total_minutes", 600), endDate: "2026-11-09" };
    expect(() => dailyLoad(work, capacityOf())).toThrow(RangeError);
  });
});

describe("changing the mode of an allocation", () => {
  const capacity = capacityOf({
    patterns: [{ effectiveFrom: "2026-01-01", minutes: fiveDays }],
  });

  it("keeps the total through all three modes", () => {
    const half = effort("percent", 5000);
    expect(convertEffort(half, "minutes_per_day", capacity)).toEqual({
      value: 240,
      total: 960,
      keepsTotal: true,
    });
    expect(convertEffort(half, "total_minutes", capacity)?.value).toBe(960);
    expect(convertEffort(effort("total_minutes", 960), "percent", capacity)?.value).toBe(
      5000,
    );
  });

  it("says when the other mode cannot hold the total, within its limits", () => {
    expect(convertEffort(effort("minutes_per_day", 720), "percent", capacity)).toEqual({
      value: 10_000,
      total: 1920,
      keepsTotal: false,
    });
    // DOM-007 §4: at least 1%, which is 100 basis points.
    expect(convertEffort(effort("total_minutes", 1), "percent", capacity)?.value).toBe(
      100,
    );
  });

  it("has no answer when the dates hold no capacity", () => {
    const weekend = { ...effort("percent", 5000), startDate: "2026-11-07" };
    expect(convertEffort(weekend, "minutes_per_day", capacity)).toBeNull();
  });
});

describe("an allocation that ends earlier", () => {
  const capacity = capacityOf();
  it("keeps the minutes of the days until then", () => {
    expect(endingOn(effort("percent", 5000), "2026-11-03", capacity)).toEqual({
      ...effort("percent", 5000),
      endDate: "2026-11-03",
    });
    // 333, 333 and 334 before: the total loses the last of them.
    const ended = endingOn(effort("total_minutes", 1000), "2026-11-04", capacity);
    expect(ended).toMatchObject({ endDate: "2026-11-04", value: 666 });
  });

  it("is nothing when it would end before its first minute", () => {
    expect(endingOn(effort("percent", 5000), "2026-11-01", capacity)).toBeNull();
    const late = { ...effort("total_minutes", 480), startDate: "2026-11-04" };
    expect(endingOn(late, "2026-11-04", capacity)).toBeNull();
  });

  it("stays as it is when it ends before that day anyway", () => {
    const work = effort("total_minutes", 1000);
    expect(endingOn(work, week.endDate, capacity)).toBe(work);
  });
});

it("only a total has to be spread over all of its dates", () => {
  const cut = (mode: Effort["mode"]) =>
    within(effort(mode, 480), "2026-11-03", "2026-11-04").startDate;
  expect(cut("percent")).toBe("2026-11-03");
  expect(cut("total_minutes")).toBe(week.startDate);
});
