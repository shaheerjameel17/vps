// @vitest-environment jsdom
// The timeline's scale, lines and words (Linear PLT-128, PLT-139; ENG-006 §23.1).
import { cleanup, render, screen } from "@testing-library/react";
import { Timeline, type TimelineProps } from "@vps/ui";
import { afterEach, expect, it, vi } from "vitest";
import { day } from "../src/day";
import { provided } from "./provided";

afterEach(cleanup);

const show = (props: Partial<TimelineProps>) =>
  render(
    provided(
      <Timeline
        aria-label="Plan"
        rowLabel="Item"
        startDate={day("2026-12-09")}
        endDate={day("2027-01-08")}
        {...props}
      />,
      { locale: "en-GB", today: day("2026-12-16") },
    ),
  );
const place = (key: string) => {
  const { style } = document.querySelector(`[data-key="${key}"]`) as HTMLElement;
  return ["--from", "--length", "--lane"].map((name) =>
    Number(style.getPropertyValue(name)),
  );
};
const bar = (id: string, startDate: string, endDate: string, more = {}) => ({
  id,
  label: id,
  startDate: day(startDate),
  endDate: day(endDate),
  ...more,
});

it("counts in working days from the Monday, and clips a bar to the dates shown", () => {
  show({
    rows: [
      { id: "a", label: "A", bars: [bar("week", "2026-12-14", "2026-12-18")] },
      { id: "b", label: "B", bars: [bar("over-weekend", "2026-12-12", "2026-12-20")] },
      { id: "c", label: "C", bars: [bar("long", "2026-11-01", "2027-03-01")] },
      { id: "d", label: "D", bars: [bar("gone", "2026-10-01", "2026-10-09")] },
    ],
  });
  expect(place("week")).toEqual([5, 5, 0]);
  expect(place("over-weekend")).toEqual([5, 5, 0]);
  expect(place("long")).toEqual([0, 25, 0]);
  const long = document.querySelector('[data-key="long"] .vps-bar');
  expect(long?.hasAttribute("data-starts-before")).toBe(true);
  expect(long?.hasAttribute("data-ends-after")).toBe(true);
  expect(document.querySelector('[data-key="gone"]')).toBeNull();
});

it("stacks what overlaps, and puts a due date after the bar that ends on it", () => {
  show({
    rows: [
      {
        id: "a",
        label: "A",
        bars: [
          bar("one", "2026-12-07", "2026-12-18"),
          bar("two", "2026-12-14", "2026-12-31"),
        ],
        markers: [{ id: "due", kind: "due", label: "Report", date: day("2026-12-18") }],
      },
    ],
  });
  expect(place("one")).toEqual([0, 10, 0]);
  expect(place("two")).toEqual([5, 14, 1]);
  expect(place("due")).toEqual([10, 0, 0]);
});

it("says everything in words, on the bar and on the row", () => {
  show({
    closedDays: [{ date: day("2026-12-25"), label: "Public holiday" }],
    rows: [
      {
        id: "a",
        label: "Amina Farooq",
        description: "Designer",
        closedDays: [
          { date: day("2026-12-21"), label: "Leave" },
          { date: day("2026-12-22"), label: "Leave" },
        ],
        bars: [
          bar("+8 h", "2026-12-14", "2026-12-18", { kind: "over", isAcknowledged: true }),
          bar("Portal", "2026-12-28", "2026-12-28", {
            kind: "tentative",
            details: [{ label: "Load", value: "50%" }],
          }),
        ],
      },
    ],
  });
  const over = "+8 h, Dates 14 Dec to 18 Dec, Status Over capacity, Acknowledged";
  const portal = "Portal, Dates 28 Dec, Status Tentative, Load 50%";
  expect(screen.getAllByRole("gridcell").map((cell) => cell.ariaLabel)).toEqual([
    over,
    portal,
  ]);
  const row = screen.getByRole("row", { name: "Amina Farooq" });
  const description = document.getElementById(row.getAttribute("aria-describedby") ?? "");
  expect(description?.textContent).toBe(
    `Designer. ${over}. ${portal}. 21 Dec to 22 Dec: Leave`,
  );
  expect(screen.getAllByRole("columnheader")[1]?.textContent).toContain(
    "7 Dec 2026 to 10 Jan 2027. Today 16 Dec. 25 Dec: Public holiday",
  );
});

it("shows the empty state for no rows and for dates it cannot read, and never throws", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  show({ rows: [] });
  expect(screen.getByText("Nothing on the timeline")).toBeTruthy();
  cleanup();
  show({ rows: [{ id: "a", label: "A" }], endDate: "soon" as never });
  expect(screen.getByText("Nothing on the timeline")).toBeTruthy();
  cleanup();
  show({
    rows: [{ id: "a", label: "A", bars: [bar("back", "2026-12-18", "2026-12-14")] }],
  });
  expect(screen.queryAllByRole("gridcell")).toHaveLength(0);
  warn.mockRestore();
});
