import { capacitySeries, type AllocatedWork, type WorkCalendar } from "../src/index";

export const week = { startDate: "2026-11-02", endDate: "2026-11-08" };
export const fourDays = [480, 480, 480, 480, 0, 0, 0];
export const fiveDays = [480, 480, 480, 480, 480, 0, 0];

/** DOM-006 §10 person P. */
export function calendar(values: Partial<WorkCalendar> = {}): WorkCalendar {
  return {
    patterns: [{ effectiveFrom: "2026-01-01", minutes: fourDays }],
    holidays: [{ date: "2026-11-04", minutesOff: null }],
    timeOff: [],
    startDate: null,
    endDate: null,
    ...values,
  };
}

export const capacityOf = (values: Partial<WorkCalendar> = {}) =>
  capacitySeries(calendar(values), week.startDate, week.endDate);

export function allocated(values: Partial<AllocatedWork> = {}): AllocatedWork {
  return {
    ...week,
    mode: "percent",
    value: 5000,
    status: "active",
    probability: 100,
    isBillable: true,
    ...values,
  };
}

export const sum = (values: Iterable<number>) =>
  [...values].reduce((total, value) => total + value, 0);
