// @vitest-environment jsdom
// Focused cell, day marks and unfilled hours in the Planner grid (Linear PLT-150; ENG-006 §23.2).
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PlannerGrid, type PlannerRow, type PlannerWeek } from "@vps/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import { day } from "../src/day";
import { provided } from "./provided";

afterEach(cleanup);

const weeks: readonly PlannerWeek[] = [
  { id: "w1", startDate: day("2026-12-14"), label: "W1", capacityMinutes: 2400 },
  { id: "w2", startDate: day("2026-12-21"), label: "W2", capacityMinutes: 2400 },
];
const rows: readonly PlannerRow[] = [
  {
    id: "ada",
    name: "Ada Lovelace",
    cells: {
      w1: {
        committedMinutes: 2160,
        overDays: [{ date: day("2026-12-16"), label: "10 h of 8 h" }],
      },
      w2: {
        committedMinutes: 960,
        capacityMinutes: 1440,
        closedDays: [
          { date: day("2026-12-24"), label: "Annual leave" },
          { date: day("2026-12-25"), label: "Public holiday" },
        ],
      },
    },
  },
  {
    id: "need",
    name: "Unfilled: Designer",
    kind: "unfilled",
    cells: {
      w1: { committedMinutes: 960 },
      w2: { committedMinutes: 0, tentativeMinutes: 2250 },
    },
  },
];

const grid = (props: Partial<Parameters<typeof PlannerGrid>[0]> = {}) =>
  render(
    provided(
      <PlannerGrid
        aria-label="Planner"
        weeks={weeks}
        rows={rows}
        showLegend
        {...props}
      />,
      { locale: "en-GB", today: day("2026-12-14") },
    ),
  );
/** What `aria-describedby` says; it reads hidden text too, as a screen reader does. */
const describedAs = (element: HTMLElement) => {
  const id = element.getAttribute("aria-describedby");
  return id === null ? null : document.getElementById(id)?.textContent;
};
const cell = (name: RegExp) => screen.getByRole("gridcell", { name });

describe("PLT-150", () => {
  it("reports the focused cell, and null on a total and when focus leaves", () => {
    const onFocusedKeyChange = vi.fn();
    grid({ onFocusedKeyChange, showTotals: true });
    cell(/^Ada Lovelace, W1/).focus();
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowRight" });
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    cell(/^Ada Lovelace, W1/).focus();
    (document.activeElement as HTMLElement).blur();
    expect(onFocusedKeyChange.mock.calls.map(([key]) => key)).toEqual([
      "ada:w1",
      "ada:w2",
      "need:w2",
      null,
      "ada:w1",
      null,
    ]);
  });

  it("marks each closed day in its place, and says why in the description", () => {
    grid();
    const marked = cell(/^Ada Lovelace, W2/);
    const places = [...marked.querySelectorAll<HTMLElement>(".vps-planner__closed-day")];
    expect(places.map((mark) => mark.style.getPropertyValue("--weekday"))).toEqual([
      "3",
      "4",
    ]);
    expect(describedAs(marked)).toBe(
      "Closed days: Thu 24 Dec: Annual leave; Fri 25 Dec: Public holiday",
    );
    expect(screen.getByText("Closed day")).toBeTruthy();
  });

  it("marks a 90% week with one day over, and the popover lists the day", () => {
    grid();
    const marked = cell(/^Ada Lovelace, W1, 90% of 40 h$/);
    expect(marked.dataset["band"]).toBe("high");
    expect(marked.querySelector(".vps-planner__cell-icon svg")).not.toBeNull();
    expect(describedAs(marked)).toBe("Days over capacity: Wed 16 Dec: 10 h of 8 h");
    expect(screen.getByText("Over on a day")).toBeTruthy();
    fireEvent.click(marked);
    const days = within(screen.getByRole("dialog")).getByRole("list", {
      name: "Days over capacity",
    });
    expect(days.textContent).toBe("Wed 16 Dec10 h of 8 h");
  });

  it("shows an unfilled row in hours, in its own style and legend entry", () => {
    grid();
    const need = cell(/^Unfilled: Designer, W1, 16 h needed$/);
    expect(need.dataset["band"]).toBe("unfilled");
    expect(need.querySelector(".vps-planner__cell-pct")?.textContent).toBe("16 h");
    const mixed = cell(/^Unfilled: Designer, W2, 37:30 h needed$/);
    expect(mixed.querySelector(".vps-planner__cell-pct")?.textContent).toBe("37:30");
    expect(screen.getByText("Unfilled need")).toBeTruthy();
    fireEvent.click(need);
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("Needed: 16 h");
    expect(dialog.textContent).not.toContain("%");
  });

  it("adds nothing to a planner with no marks and no unfilled rows", () => {
    grid({
      rows: [{ id: "ada", name: "Ada", cells: { w1: { committedMinutes: 480 } } }],
    });
    for (const entry of ["Closed day", "Over on a day", "Unfilled need"]) {
      expect(screen.queryByText(entry)).toBeNull();
    }
    expect(describedAs(cell(/^Ada, W1/))).toBeNull();
  });
});
