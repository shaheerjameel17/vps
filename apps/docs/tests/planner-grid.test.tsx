// @vitest-environment jsdom
import {
  Button,
  Dialog,
  parsePlannerCellKey,
  plannerCellKey,
  PlannerGrid,
  VultoProvider,
  type PlannerRow,
  type PlannerWeek,
} from "@vps/ui";
import {
  computePlannerPercent,
  derivePlannerCell,
  formatPlannerCellLabel,
  formatPlannerHours,
  getPlannerHeatBand,
  setPlannerCellRenderListener,
} from "@vps/ui/internal";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { day } from "../src/day";
import { provided } from "./provided";

afterEach(cleanup);

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const weeks: readonly PlannerWeek[] = [
  {
    id: "w1",
    startDate: day("2026-12-07"),
    label: "W1",
    rangeLabel: "7–11 Dec",
    capacityMinutes: 2400,
  },
  {
    id: "w2",
    startDate: day("2026-12-14"),
    label: "W2",
    rangeLabel: "14–18 Dec",
    capacityMinutes: 2400,
  },
  {
    id: "w3",
    startDate: day("2026-12-21"),
    label: "W3",
    rangeLabel: "21–25 Dec",
    capacityMinutes: 2400,
  },
  {
    id: "w4",
    startDate: day("2026-12-28"),
    label: "W4",
    rangeLabel: "28 Dec – 1 Jan",
    capacityMinutes: 1920,
  },
  {
    id: "w5",
    startDate: day("2027-01-04"),
    label: "W5",
    rangeLabel: "4–8 Jan",
    capacityMinutes: 2400,
    isClosed: true,
  },
  {
    id: "w6",
    startDate: day("2027-01-11"),
    label: "W6",
    rangeLabel: "11–15 Jan",
    capacityMinutes: 2400,
  },
];

const rows: readonly PlannerRow[] = [
  {
    id: "studio",
    name: "Vulto Studio",
    subtitle: "Delivery · 40 h",
    cells: {
      w1: { committedMinutes: 0 },
      w2: { committedMinutes: 960 },
      w3: { committedMinutes: 3000 },
      w4: {
        committedMinutes: 1632,
        tentativeMinutes: 288,
        allocations: [
          {
            id: "a1",
            project: "Vulto Studio",
            projectKey: "VLT-STD",
            minutes: 1632,
            color: "3",
          },
          {
            id: "a2",
            project: "Markaz ERP",
            projectKey: "MRK-ERP",
            minutes: 288,
            isTentative: true,
            color: "8",
          },
        ],
      },
      w5: { committedMinutes: 1920 },
      w6: { committedMinutes: 2880, isAcknowledged: true },
    },
  },
  {
    id: "sana",
    name: "Sana Tariq",
    subtitle: "Frontend · 40 h",
    cells: {
      w1: { committedMinutes: 2400 },
      w2: { committedMinutes: 0, tentativeMinutes: 1200 },
      w3: { committedMinutes: 1920 },
      w4: { committedMinutes: 1920 },
      w5: { committedMinutes: 1440 },
      w6: { committedMinutes: 0 },
    },
  },
];

describe("PLT-95 PlannerGrid helpers", () => {
  it("formats integer minutes into prose hours per ENG-006 §9 and §19.6 via formatDuration", () => {
    expect(formatPlannerHours(0)).toBe("0 m");
    expect(formatPlannerHours(45)).toBe("45 m");
    expect(formatPlannerHours(150)).toBe("2 h 30 m");
    expect(formatPlannerHours(1920)).toBe("32 h");
    expect(formatPlannerHours(Number.NaN)).toBe("0 m");
    expect(formatPlannerHours(Number.POSITIVE_INFINITY)).toBe("0 m");
    expect(formatPlannerHours(-60)).toBe("0 m");
  });

  it("maps committed percentage to ENG-006 §3.3 heat bands", () => {
    expect(getPlannerHeatBand(0)).toBe("empty");
    expect(getPlannerHeatBand(49)).toBe("low");
    expect(getPlannerHeatBand(50)).toBe("mid");
    expect(getPlannerHeatBand(89)).toBe("mid");
    expect(getPlannerHeatBand(90)).toBe("high");
    expect(getPlannerHeatBand(100)).toBe("high");
    expect(getPlannerHeatBand(101)).toBe("over");
    expect(computePlannerPercent(1632, 1920)).toBe(85);
  });

  it("builds full accessible text for every cell state so colour is never the only signal", () => {
    expect(
      formatPlannerCellLabel({
        rowName: "Vulto Studio",
        weekLabel: "W4",
        committedMinutes: 1632,
        tentativeMinutes: 288,
        capacityMinutes: 1920,
        isClosed: false,
        isAcknowledged: false,
      }),
    ).toBe("Vulto Studio, W4, 85% +15% of 32 h, tentative");

    expect(
      formatPlannerCellLabel({
        rowName: "Vulto Studio",
        weekLabel: "W3",
        committedMinutes: 3000,
        tentativeMinutes: 0,
        capacityMinutes: 2400,
        isClosed: false,
        isAcknowledged: true,
      }),
    ).toBe("Vulto Studio, W3, 125% of 40 h, overallocated by 10 h, acknowledged");

    expect(
      formatPlannerCellLabel({
        rowName: "Vulto Studio",
        weekLabel: "W5",
        committedMinutes: 1920,
        tentativeMinutes: 0,
        capacityMinutes: 2400,
        isClosed: true,
        isAcknowledged: false,
      }),
    ).toBe("Vulto Studio, W5, 80% of 40 h, closed week");
  });
});

describe("PLT-111 A-17 cell math edge cases", () => {
  it("handles zero capacity without reporting 0% empty when work is committed", () => {
    const idleZero = derivePlannerCell({
      committedMinutes: 0,
      tentativeMinutes: 0,
      capacityMinutes: 0,
    });
    expect(idleZero.band).toBe("empty");
    expect(idleZero.isOver).toBe(false);
    expect(idleZero.displayValue).toBe("—");
    expect(
      formatPlannerCellLabel({
        rowName: "On leave",
        weekLabel: "W1",
        committedMinutes: 0,
        tentativeMinutes: 0,
        capacityMinutes: 0,
        isClosed: false,
        isAcknowledged: false,
      }),
    ).toBe("On leave, W1, no capacity, empty");

    const workOnLeave = derivePlannerCell({
      committedMinutes: 480,
      tentativeMinutes: 0,
      capacityMinutes: 0,
    });
    expect(workOnLeave.band).toBe("over");
    expect(workOnLeave.isOver).toBe(true);
    expect(workOnLeave.excessMinutes).toBe(480);
    expect(workOnLeave.displayValue).toBe("8 h");
    expect(
      formatPlannerCellLabel({
        rowName: "On leave",
        weekLabel: "W1",
        committedMinutes: 480,
        tentativeMinutes: 0,
        capacityMinutes: 0,
        isClosed: false,
        isAcknowledged: false,
      }),
    ).toBe("On leave, W1, 8 h of 0 m, overallocated by 8 h");

    const tentativeZero = derivePlannerCell({
      committedMinutes: 0,
      tentativeMinutes: 240,
      capacityMinutes: 0,
    });
    expect(tentativeZero.isPureTentative).toBe(true);
    expect(tentativeZero.displayValue).toBe("+4 h");
    expect(
      formatPlannerCellLabel({
        rowName: "On leave",
        weekLabel: "W1",
        committedMinutes: 0,
        tentativeMinutes: 240,
        capacityMinutes: 0,
        isClosed: false,
        isAcknowledged: false,
      }),
    ).toBe("On leave, W1, +4 h of 0 m, tentative");
  });

  it("guards NaN and Infinity so cells never throw, render NaN, or fall into over", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const derived = derivePlannerCell({
        committedMinutes: bad,
        tentativeMinutes: bad,
        capacityMinutes: bad,
      });
      expect(derived.band).toBe("empty");
      expect(derived.isOver).toBe(false);
      expect(derived.committedMinutes).toBe(0);
      expect(derived.capacityMinutes).toBe(0);
      expect(computePlannerPercent(bad, 2400)).toBe(0);
      expect(computePlannerPercent(2400, bad)).toBe(0);
      expect(getPlannerHeatBand(bad)).toBe("empty");
      const label = formatPlannerCellLabel({
        rowName: "Bad",
        weekLabel: "W1",
        committedMinutes: bad,
        tentativeMinutes: bad,
        capacityMinutes: bad,
        isClosed: false,
        isAcknowledged: false,
      });
      expect(label).not.toContain("NaN");
      expect(label).not.toContain("Infinity");
    }
  });

  it("decides overallocation from whole minutes (1-minute over vs exactly full)", () => {
    const oneMinOver = derivePlannerCell({
      committedMinutes: 2401,
      tentativeMinutes: 0,
      capacityMinutes: 2400,
    });
    expect(oneMinOver.committedPercent).toBe(100);
    expect(oneMinOver.isOver).toBe(true);
    expect(oneMinOver.excessMinutes).toBe(1);
    expect(oneMinOver.band).toBe("over");
    expect(
      formatPlannerCellLabel({
        rowName: "Nadia",
        weekLabel: "W1",
        committedMinutes: 2401,
        tentativeMinutes: 0,
        capacityMinutes: 2400,
        isClosed: false,
        isAcknowledged: false,
      }),
    ).toBe("Nadia, W1, 100% of 40 h, overallocated by 1 m");

    const exactFull = derivePlannerCell({
      committedMinutes: 2400,
      tentativeMinutes: 0,
      capacityMinutes: 2400,
    });
    expect(exactFull.committedPercent).toBe(100);
    expect(exactFull.isOver).toBe(false);
    expect(exactFull.excessMinutes).toBe(0);
    expect(exactFull.band).toBe("high");
    expect(
      formatPlannerCellLabel({
        rowName: "Nadia",
        weekLabel: "W1",
        committedMinutes: 2400,
        tentativeMinutes: 0,
        capacityMinutes: 2400,
        isClosed: false,
        isAcknowledged: false,
      }),
    ).toBe("Nadia, W1, 100% of 40 h");
  });
});

describe("PLT-111 A-18 render cost at 5,200 cells", () => {
  it("re-renders O(1) cells (2 cells) when focus moves with ArrowRight", () => {
    const benchWeeks: PlannerWeek[] = Array.from({ length: 26 }, (_, i) => ({
      id: `w${i + 1}`,
      startDate: day("2026-12-07"),
      label: `W${i + 1}`,
      capacityMinutes: 2400,
    }));
    const benchRows: PlannerRow[] = Array.from({ length: 200 }, (_, r) => ({
      id: `p${r + 1}`,
      name: `Person ${r + 1}`,
      cells: Object.fromEntries(
        benchWeeks.map((w, c) => [w.id, { committedMinutes: ((r + c) % 6) * 480 }]),
      ),
    }));

    const renderedKeys: string[] = [];
    setPlannerCellRenderListener((key) => renderedKeys.push(key));
    try {
      const { container } = render(
        provided(
          <PlannerGrid
            aria-label="Scale planner"
            weeks={benchWeeks}
            rows={benchRows}
            showTotals
          />,
        ),
      );
      expect(renderedKeys.length).toBe(5200);
      renderedKeys.length = 0;

      const first = container.querySelector(
        '.vps-planner__cell[tabindex="0"]',
      ) as HTMLElement;
      expect(first).toBeTruthy();
      first.focus();
      // Focusing the already-focused initial tab stop skips setFocusPos completely.
      expect(renderedKeys.length).toBe(0);

      fireEvent.keyDown(first, { key: "ArrowRight" });
      expect(renderedKeys.length).toBe(2);
    } finally {
      setPlannerCellRenderListener(null);
    }
  });
});

describe("PLT-111 A-34 initial tab stop, group/totals navigation, aria-colspan, aria-selected, and labels", () => {
  it("sets initial tab stop to selectedKey and marks unselected cells aria-selected=false", () => {
    render(
      provided(
        <PlannerGrid
          aria-label="Resource planner"
          weeks={weeks}
          rows={rows}
          selectedKey={plannerCellKey("sana", "w3")}
        />,
      ),
    );
    const sanaW3 = screen.getByRole("gridcell", { name: /^Sana Tariq, W3,/ });
    const studioW1 = screen.getByRole("gridcell", { name: /^Vulto Studio, W1,/ });
    expect(sanaW3.getAttribute("tabindex")).toBe("0");
    expect(sanaW3.getAttribute("aria-selected")).toBe("true");
    expect(studioW1.getAttribute("tabindex")).toBe("-1");
    expect(studioW1.getAttribute("aria-selected")).toBe("false");
  });

  it("uses aria-colspan on group rows and navigates group and totals rows with grid keys", () => {
    const firstRow = rows[0];
    const secondRow = rows[1];
    if (!firstRow || !secondRow) throw new Error("Expected at least two fixture rows");
    render(
      provided(
        <PlannerGrid
          aria-label="Grouped planner"
          weeks={weeks}
          groups={[
            { id: "g1", label: "Engineering", rows: [firstRow] },
            { id: "g2", label: "Design", rows: [secondRow] },
          ]}
          showTotals
        />,
      ),
    );

    const groupHeader = screen.getByRole("rowheader", { name: /Engineering/ });
    expect(groupHeader.getAttribute("aria-colspan")).toBe(String(weeks.length + 1));
    // Group row must not render empty filler gridcells.
    const groupRow = groupHeader.closest('[role="row"]');
    expect(groupRow?.querySelectorAll('[role="gridcell"]').length).toBe(0);

    const firstCell = screen.getByRole("gridcell", { name: /^Vulto Studio, W1,/ });
    firstCell.focus();
    fireEvent.keyDown(firstCell, { key: "ArrowUp" });
    expect(document.activeElement).toBe(groupHeader);

    // ArrowDown returns to first data row in the same column, Ctrl+End reaches totals row.
    fireEvent.keyDown(groupHeader, { key: "ArrowDown" });
    expect(document.activeElement).toBe(firstCell);

    fireEvent.keyDown(firstCell, { key: "End", ctrlKey: true });
    const lastTotal = screen.getByRole("gridcell", { name: /^Total, W6,/ });
    expect(document.activeElement).toBe(lastTotal);

    // Ctrl+Home reaches the first navigable row (Engineering group header).
    fireEvent.keyDown(lastTotal, { key: "Home", ctrlKey: true });
    expect(document.activeElement).toBe(groupHeader);
  });

  it("allows overriding legend, closed, close details, allocations, and status strings", async () => {
    render(
      provided(
        <PlannerGrid
          aria-label="Localised planner"
          weeks={weeks}
          rows={rows}
          showLegend
          legendLabel="Legende"
          closedLabel="Geschlossen"
          closeDetailsLabel="Details schließen"
          allocationsLabel="Zuweisungen"
          labels={{
            statusCommittedTentative: "Gebucht + vorläufig",
            detailsLabel: "Details",
          }}
        />,
      ),
    );

    expect(screen.getByRole("group", { name: "Legende" })).toBeTruthy();
    expect(screen.getByText("Geschlossen")).toBeTruthy();

    const w4 = screen.getByRole("gridcell", { name: /^Vulto Studio, W4,/ });
    fireEvent.click(w4);
    const dialog = await screen.findByRole("dialog", {
      name: "Vulto Studio, W4 Details",
    });
    expect(
      within(dialog).getByRole("button", { name: "Details schließen" }),
    ).toBeTruthy();
    expect(within(dialog).getByRole("list", { name: "Zuweisungen" })).toBeTruthy();
    expect(dialog.textContent).toContain("Gebucht + vorläufig");
  });
});

describe("PLT-95 PlannerGrid semantics, states and keyboard navigation", () => {
  it("renders a real ARIA grid with week capacity headers, closed W5, heat bands and non-colour cues", () => {
    render(
      provided(
        <PlannerGrid
          aria-label="Resource planner"
          weeks={weeks}
          rows={rows}
          showTotals
          showLegend
        />,
      ),
    );

    const grid = screen.getByRole("grid", { name: "Resource planner" });
    expect(grid.getAttribute("aria-colcount")).toBe("7");
    expect(grid.getAttribute("aria-rowcount")).toBe("4");

    // Capacity header W4 = 32 h, W5 = Closed.
    const w4Header = screen.getByRole("columnheader", { name: /W4, capacity 32 h/ });
    expect(w4Header.textContent).toContain("32 h");
    const w5Header = screen.getByRole("columnheader", { name: /W5, closed week/ });
    expect(w5Header.getAttribute("data-closed")).toBe("true");
    expect(w5Header.textContent).toContain("Closed");

    // Heat-map cells expose state attributes and accessible text.
    const emptyCell = screen.getByRole("gridcell", {
      name: "Vulto Studio, W1, 0% of 40 h, empty",
    });
    expect(emptyCell.getAttribute("data-band")).toBe("empty");

    const lowCell = screen.getByRole("gridcell", {
      name: "Vulto Studio, W2, 40% of 40 h",
    });
    expect(lowCell.getAttribute("data-band")).toBe("low");

    const overCell = screen.getByRole("gridcell", {
      name: "Vulto Studio, W3, 125% of 40 h, overallocated by 10 h",
    });
    expect(overCell.getAttribute("data-band")).toBe("over");
    expect(overCell.getAttribute("data-acknowledged")).toBeNull();

    const tentativeCell = screen.getByRole("gridcell", {
      name: "Vulto Studio, W4, 85% +15% of 32 h, tentative",
    });
    expect(tentativeCell.getAttribute("data-band")).toBe("mid");
    expect(tentativeCell.getAttribute("data-tentative")).toBe("true");
    expect(tentativeCell.textContent).toContain("85%");
    expect(tentativeCell.textContent).toContain("+15%");

    const closedCell = screen.getByRole("gridcell", {
      name: "Vulto Studio, W5, 80% of 40 h, closed week",
    });
    expect(closedCell.getAttribute("data-closed")).toBe("true");

    const ackCell = screen.getByRole("gridcell", {
      name: "Vulto Studio, W6, 120% of 40 h, overallocated by 8 h, acknowledged",
    });
    expect(ackCell.getAttribute("data-band")).toBe("over");
    expect(ackCell.getAttribute("data-acknowledged")).toBe("true");

    // Totals row aggregates committed / capacity (W4: (1632 + 1920) / (1920 + 1920) = 93%).
    const w4Total = screen.getByRole("gridcell", { name: /Total, W4, 93%/ });
    expect(w4Total.textContent).toContain("93%");
  });

  it("supports roving focus with arrows, Home/End, PageUp/PageDown, and RTL mirroring", () => {
    const { rerender } = render(
      provided(
        <div dir="ltr">
          <PlannerGrid aria-label="Resource planner" weeks={weeks} rows={rows} />
        </div>,
      ),
    );

    const cell = (pattern: RegExp) => screen.getByRole("gridcell", { name: pattern });
    const w1 = cell(/^Vulto Studio, W1,/);
    const w2 = cell(/^Vulto Studio, W2,/);
    const w5 = cell(/^Vulto Studio, W5,/);
    const w6 = cell(/^Vulto Studio, W6,/);
    const sanaW6 = cell(/^Sana Tariq, W6,/);

    expect(w1.getAttribute("tabindex")).toBe("0");
    expect(w2.getAttribute("tabindex")).toBe("-1");

    w1.focus();
    fireEvent.keyDown(w1, { key: "ArrowRight" });
    expect(document.activeElement).toBe(w2);
    expect(w2.getAttribute("tabindex")).toBe("0");
    expect(w1.getAttribute("tabindex")).toBe("-1");

    fireEvent.keyDown(w2, { key: "Home" });
    expect(document.activeElement).toBe(w1);

    fireEvent.keyDown(w1, { key: "PageDown" });
    expect(document.activeElement).toBe(w5);

    fireEvent.keyDown(w5, { key: "PageUp" });
    expect(document.activeElement).toBe(w1);

    fireEvent.keyDown(w1, { key: "End" });
    expect(document.activeElement).toBe(w6);

    fireEvent.keyDown(w6, { key: "ArrowDown" });
    expect(document.activeElement).toBe(sanaW6);

    // RTL reverses ArrowLeft / ArrowRight via VultoProvider locale / useLocale().direction.
    rerender(
      <VultoProvider locale="ar">
        <div dir="rtl">
          <PlannerGrid aria-label="Resource planner" weeks={weeks} rows={rows} />
        </div>
      </VultoProvider>,
    );
    const rtlW1 = cell(/^Vulto Studio, W1,/);
    const rtlW2 = cell(/^Vulto Studio, W2,/);
    rtlW1.focus();
    fireEvent.keyDown(rtlW1, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(rtlW2);
    fireEvent.keyDown(rtlW2, { key: "ArrowRight" });
    expect(document.activeElement).toBe(rtlW1);
  });

  it("opens cell detail popover on Enter, calls onAction, and returns focus on Escape", async () => {
    const onAction = vi.fn();
    const onSelectionChange = vi.fn();
    render(
      provided(
        <PlannerGrid
          aria-label="Resource planner"
          weeks={weeks}
          rows={rows}
          onAction={onAction}
          onSelectionChange={onSelectionChange}
        />,
      ),
    );

    const w4 = screen.getByRole("gridcell", { name: /^Vulto Studio, W4,/ });
    w4.focus();
    fireEvent.keyDown(w4, { key: "Enter" });

    expect(onSelectionChange).toHaveBeenCalledWith(plannerCellKey("studio", "w4"));
    const dialog = await screen.findByRole("dialog", {
      name: "Vulto Studio, W4 details",
    });
    expect(
      dialog.closest(".vps-planner__popover")?.getAttribute("aria-labelledby"),
    ).toBeNull();
    expect(dialog.textContent).toContain("Capacity 32 h");
    expect(dialog.textContent).toContain("VLT-STD");
    expect(dialog.textContent).toContain("MRK-ERP");

    // Clicking the action button calls onAction and closes the popover.
    fireEvent.click(within(dialog).getByRole("button", { name: "Allocate" }));
    expect(onAction).toHaveBeenCalledWith("studio:w4");
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Vulto Studio, W4 details" }),
      ).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(w4));

    // Reopen and close with Escape.
    fireEvent.keyDown(w4, { key: "Enter" });
    const reopened = await screen.findByRole("dialog", {
      name: "Vulto Studio, W4 details",
    });
    fireEvent.keyDown(reopened, { key: "Escape" });
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Vulto Studio, W4 details" }),
      ).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(w4));
  });

  it("closes an open cell popover when a modal Dialog opens (ENG-006 §19.4)", async () => {
    function Harness() {
      const [modalOpen, setModalOpen] = useState(false);
      return provided(
        <>
          <Button onPress={() => setModalOpen(true)}>Open modal</Button>
          <PlannerGrid aria-label="Resource planner" weeks={weeks} rows={rows} />
          <Dialog title="Allocate" isOpen={modalOpen} onOpenChange={setModalOpen}>
            Modal body
          </Dialog>
        </>,
      );
    }

    render(<Harness />);
    const w4 = screen.getByRole("gridcell", { name: /^Vulto Studio, W4,/ });
    fireEvent.click(w4);
    expect(
      await screen.findByRole("dialog", { name: "Vulto Studio, W4 details" }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Open modal" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Vulto Studio, W4 details" }),
      ).toBeNull(),
    );
  });

  it("renders skeleton rows with aria-busy in loading state and empty state when rows are empty", () => {
    const { rerender } = render(
      provided(
        <PlannerGrid
          aria-label="Resource planner"
          weeks={weeks}
          rows={[]}
          isPending
          loadingRowCount={3}
          loadingLabel="capacity"
        />,
      ),
    );

    const grid = screen.getByRole("grid", { name: "Resource planner" });
    expect(grid.getAttribute("aria-busy")).toBe("true");
    expect(grid.querySelectorAll(".vps-planner__row--skeleton")).toHaveLength(3);

    rerender(
      provided(
        <PlannerGrid
          aria-label="Resource planner"
          weeks={weeks}
          rows={[]}
          renderEmptyState={() => <p>Custom empty planner</p>}
        />,
      ),
    );
    expect(screen.getByText("Custom empty planner")).toBeTruthy();

    rerender(
      provided(<PlannerGrid aria-label="Resource planner" weeks={weeks} rows={[]} />),
    );
    expect(screen.getByText("No planner rows")).toBeTruthy();
  });

  it("encodes and parses plannerCellKey without colliding on colons in ids", () => {
    const key = plannerCellKey("org:1:user", "2026:W4");
    expect(key).not.toBe("org:1:user:2026:W4");
    expect(parsePlannerCellKey(key)).toEqual({ rowId: "org:1:user", weekId: "2026:W4" });
    expect(parsePlannerCellKey("not-a-cell-key")).toBeNull();
    expect(parsePlannerCellKey("a:b:c")).toBeNull();
  });
});
