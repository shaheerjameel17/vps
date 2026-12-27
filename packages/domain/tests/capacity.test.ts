import { describe, expect, it } from "vitest";
import {
  capacityDays,
  capacitySeries,
  standardCalendar,
  type TimeOffSpan,
} from "../src/index";
import { calendar, capacityOf, fiveDays, fourDays, sum, week } from "./support";

const leave = (date: string, values: Partial<TimeOffSpan> = {}): TimeOffSpan => ({
  startDate: date,
  endDate: date,
  minutesPerDay: null,
  status: "approved",
  ...values,
});

describe("DOM-006 §4 capacity", () => {
  it("DOM-006-T1 four days with a Wednesday holiday hold 1,440 minutes", () => {
    expect(Object.values(capacityOf())).toEqual([480, 480, 0, 480, 0, 0, 0]);
    expect(sum(Object.values(capacityOf()))).toBe(1440);
  });

  it("DOM-006-T5 a half-day holiday leaves 240", () => {
    const capacity = capacityOf({ holidays: [{ date: "2026-11-03", minutesOff: 240 }] });
    expect(capacity["2026-11-03"]).toBe(240);
  });

  it("DOM-006-T6 a full holiday with partial leave on top is 0, never less", () => {
    const timeOff = [leave("2026-11-04", { minutesPerDay: 300 })];
    expect(capacityOf({ timeOff })["2026-11-04"]).toBe(0);
  });

  it("DOM-006-T7 pending leave changes no capacity and is reported as a risk", () => {
    const timeOff = [leave("2026-11-03", { status: "pending" })];
    expect(capacityOf({ timeOff })).toEqual(capacityOf());
    const days = capacityDays(calendar({ timeOff }), week.startDate, week.endDate);
    expect(days.map(({ pendingLeave }) => pendingLeave)).toEqual([0, 480, 0, 0, 0, 0, 0]);
  });

  it("the risk of pending leave is only what it would still take away", () => {
    const timeOff = [
      leave("2026-11-03", { minutesPerDay: 400 }),
      leave("2026-11-03", { status: "pending", minutesPerDay: 200 }),
      leave("2026-11-04", { status: "pending" }),
    ];
    const days = capacityDays(calendar({ timeOff }), "2026-11-03", "2026-11-04");
    expect(days.map(({ pendingLeave }) => pendingLeave)).toEqual([80, 0]);
  });

  it("DOM-006-T8 there is no capacity before the first or after the last day", () => {
    const capacity = capacityOf({ startDate: "2026-11-03", endDate: "2026-11-03" });
    expect(Object.values(capacity)).toEqual([0, 480, 0, 0, 0, 0, 0]);
  });

  it("DOM-006-T10 a new pattern counts from its Thursday, whatever the order given", () => {
    const patterns = [
      { effectiveFrom: "2026-11-05", minutes: fiveDays.map((minutes) => minutes / 2) },
      { effectiveFrom: "2026-01-01", minutes: fourDays },
    ];
    expect(Object.values(capacityOf({ patterns }))).toEqual([
      480, 480, 0, 240, 240, 0, 0,
    ]);
  });

  it("DOM-006-T11 the same date label is the same day for people in other zones", () => {
    // Nothing here knows a time zone: two people add up by label alone.
    const designer = capacityOf({
      patterns: [{ effectiveFrom: "2026-01-01", minutes: fiveDays }],
      holidays: [],
    });
    const developer = capacityOf();
    expect(Object.keys(designer)).toEqual(Object.keys(developer));
    expect((designer["2026-11-02"] ?? 0) + (developer["2026-11-02"] ?? 0)).toBe(960);
  });

  it("cancelled leave counts for nothing, approved leave takes a full or a partial day", () => {
    const on = (values: Partial<TimeOffSpan>) =>
      capacityOf({ timeOff: [leave("2026-11-03", values)] })["2026-11-03"];
    expect(on({ status: "cancelled" })).toBe(480);
    expect(on({})).toBe(0);
    expect(on({ minutesPerDay: 120 })).toBe(360);
  });

  it("the larger of a holiday and a closure on the same date counts, not both", () => {
    const holidays = [
      { date: "2026-11-03", minutesOff: 120 },
      { date: "2026-11-03", minutesOff: 240 },
    ];
    expect(capacityOf({ holidays })["2026-11-03"]).toBe(240);
  });

  it("nobody has capacity before their first pattern", () => {
    const patterns = [{ effectiveFrom: "2026-11-03", minutes: fourDays }];
    expect(capacityOf({ patterns })["2026-11-02"]).toBe(0);
  });

  it("DOM-007 §3 the organization's standard day leaves out closures only", () => {
    const standard = standardCalendar({
      minutes: fiveDays,
      closures: [{ date: "2026-11-03", minutesOff: null }],
    });
    expect(Object.values(capacitySeries(standard, week.startDate, week.endDate))).toEqual(
      [480, 0, 480, 480, 480, 0, 0],
    );
  });
});
