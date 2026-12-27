import { expect, it } from "vitest";
import { dayText, daysText as range, percentText, shiftDay } from "../src/format";

/** The locale puts thin spaces around the dash. */
const daysText = (start: string, end: string) => range(start, end).replaceAll(/\s/g, " ");

it("writes dates and ranges the short way", () => {
  expect(dayText("2027-01-04")).toBe("4 Jan 2027");
  expect(daysText("2027-01-04", "2027-01-08")).toBe("4 – 8 Jan 2027");
  expect(daysText("2026-12-28", "2027-01-08")).toBe("28 Dec 2026 – 8 Jan 2027");
  expect(daysText("2027-01-04", "2027-01-04")).toBe("4 Jan 2027");
});

it("moves a date over a month, a year and a change of the clocks", () => {
  expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  expect(shiftDay("2027-03-27", 2)).toBe("2027-03-29");
  expect(shiftDay("2027-03-01", -1)).toBe("2027-02-28");
});

it("writes basis points as percent", () => {
  expect(percentText(5000)).toBe("50%");
  expect(percentText(1250)).toBe("12.5%");
});
