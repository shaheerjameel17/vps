// The identities of DOM-007 §5 for any calendar and any work, not only the examples.
import * as fc from "fast-check";
import { expect, it } from "vitest";
import {
  addDays,
  capacitySeries,
  dailyLoad,
  dailyMeasures,
  eachDate,
  hasCapacity,
  type AllocatedWork,
  type Effort,
  type WorkCalendar,
} from "../src/index";
import { sum } from "./support";

const first = "2026-10-01";
const last = addDays(first, 120);
const date = fc.integer({ min: 0, max: 120 }).map((days) => addDays(first, days));
const range = fc
  .tuple(date, date)
  .map(([a, b]) => (a < b ? { startDate: a, endDate: b } : { startDate: b, endDate: a }));
const minutes = fc.integer({ min: 0, max: 1440 });
const maybe = <Value>(value: fc.Arbitrary<Value>) => fc.option(value, { nil: null });

const calendar: fc.Arbitrary<WorkCalendar> = fc.record({
  patterns: fc.uniqueArray(
    fc.record({
      effectiveFrom: fc.oneof(fc.constant("2020-01-01"), date),
      minutes: fc.array(minutes, { minLength: 7, maxLength: 7 }),
    }),
    { minLength: 1, maxLength: 3, selector: ({ effectiveFrom }) => effectiveFrom },
  ),
  holidays: fc.array(fc.record({ date, minutesOff: maybe(minutes) }), { maxLength: 6 }),
  timeOff: fc.array(
    fc
      .tuple(range, maybe(minutes), fc.constantFrom("pending", "approved", "cancelled"))
      .map(([dates, minutesPerDay, status]) => ({ ...dates, minutesPerDay, status })),
    { maxLength: 4 },
  ),
  startDate: maybe(date),
  endDate: maybe(date),
});

const effort: fc.Arbitrary<Effort> = fc
  .tuple(
    range,
    fc.oneof(
      fc.record({
        mode: fc.constant("percent" as const),
        value: fc.integer({ min: 100, max: 10_000 }),
      }),
      fc.record({
        mode: fc.constant("minutes_per_day" as const),
        value: fc.integer({ min: 1, max: 1440 }),
      }),
      fc.record({
        mode: fc.constant("total_minutes" as const),
        value: fc.integer({ min: 1, max: 200_000 }),
      }),
    ),
  )
  .map(([dates, amount]) => ({ ...dates, ...amount }));

const work: fc.Arbitrary<AllocatedWork> = fc
  .tuple(
    effort,
    fc.constantFrom(
      "tentative",
      "confirmed",
      "active",
      "on_hold",
      "completed",
      "cancelled",
    ),
    fc.integer({ min: 0, max: 100 }),
    fc.boolean(),
  )
  .map(([amount, status, probability, isBillable]) => ({
    ...amount,
    status,
    probability,
    isBillable,
  }));

it("DOM-007 §5 K = C + A, K = C + F − O and B ≤ F ≤ K on every day", () => {
  fc.assert(
    fc.property(calendar, fc.array(work, { maxLength: 6 }), (person, allocations) => {
      const capacity = capacitySeries(person, first, last);
      const days = dailyMeasures({
        startDate: first,
        endDate: last,
        capacity,
        work: allocations,
      });
      expect(days).toHaveLength(121);
      for (const day of days) {
        expect(day.capacity).toBeGreaterThanOrEqual(0);
        expect(day.committed + day.availability).toBe(day.capacity);
        expect(day.committed + day.free - day.overallocation).toBe(day.capacity);
        expect(day.expectedBench).toBeLessThanOrEqual(day.free);
        expect(day.free).toBeLessThanOrEqual(day.capacity);
        expect(day.weightedTentative).toBeLessThanOrEqual(day.tentative);
      }
    }),
  );
});

it("DOM-007 §4 total minutes always add up exactly, on days with capacity only", () => {
  fc.assert(
    fc.property(calendar, effort, (person, amount) => {
      const capacity = capacitySeries(person, first, last);
      const load = dailyLoad(amount, capacity);
      expect(Object.keys(load)).toEqual(eachDate(amount.startDate, amount.endDate));
      for (const [day, value] of Object.entries(load)) {
        expect(Number.isInteger(value) && value >= 0).toBe(true);
        if (capacity[day] === 0) expect(value).toBe(0);
      }
      if (amount.mode === "total_minutes" && hasCapacity(amount, capacity)) {
        expect(sum(Object.values(load))).toBe(amount.value);
      }
    }),
  );
});

it("DOM-006 §2 the dates of a range are what single steps give, over any month and year", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 60_000 }),
      fc.integer({ min: 0, max: 400 }),
      (offset, length) => {
        const start = addDays("1950-01-01", offset);
        const steps = Array.from({ length: length + 1 }, (_, index) =>
          addDays(start, index),
        );
        expect(eachDate(start, addDays(start, length))).toEqual(steps);
      },
    ),
  );
});
