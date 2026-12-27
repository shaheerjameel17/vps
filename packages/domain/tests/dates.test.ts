import { describe, expect, it } from "vitest";
import {
  addDays,
  dateIn,
  daysBetween,
  eachDate,
  isOverdue,
  weekdayOf,
  weekStartOf,
} from "../src/index";

describe("DOM-006 §2 business dates", () => {
  it("adds days across months, years and a clock change", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
  });

  it("lists every date of a range, both ends included", () => {
    expect(eachDate("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(eachDate("2026-12-02", "2026-12-01")).toEqual([]);
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
  });

  it.each(["2026-02-30", "2026-1-5", "2026-01-05T00:00:00Z", ""])(
    "refuses %j, which is not a business date",
    (value) => {
      expect(() => addDays(value, 1)).toThrow(RangeError);
    },
  );

  it("counts weekdays from Monday, and weeks from the day the organization chose", () => {
    expect(weekdayOf("2026-11-02")).toBe(0);
    expect(weekdayOf("2026-11-08")).toBe(6);
    expect(weekStartOf("2026-11-08")).toBe("2026-11-02");
    expect(weekStartOf("2026-11-08", 6)).toBe("2026-11-08");
    expect(weekStartOf("2026-11-07", 6)).toBe("2026-11-01");
  });

  it("DOM-006-T12 a due date is overdue only when its own time zone has passed it", () => {
    const now = new Date("2026-11-07T01:00:00Z");
    expect(dateIn("Asia/Karachi", now)).toBe("2026-11-07");
    expect(dateIn("America/Los_Angeles", now)).toBe("2026-11-06");
    expect(isOverdue("2026-11-06", dateIn("America/Los_Angeles", now))).toBe(false);
    expect(isOverdue("2026-11-06", dateIn("Asia/Karachi", now))).toBe(true);
    expect(isOverdue(null, "2026-11-06")).toBe(false);
  });
});
