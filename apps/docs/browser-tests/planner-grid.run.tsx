// Real-browser regression tests for PLT-111 (audit finding A-15, WCAG 2.4.11):
// A keyboard-focused cell inside a scrolling PlannerGrid must never hide under the
// sticky header row or the sticky name column.
import { cleanup, render, screen } from "@testing-library/react";
import {
  PlannerGrid,
  VultoProvider,
  parseBusinessDate,
  type BusinessDate,
  type PlannerRow,
  type PlannerWeek,
} from "@vps/ui";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";

function day(value: string): BusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) throw new Error(`Invalid test date: ${value}`);
  return parsed;
}

const scrollWeeks: readonly PlannerWeek[] = Array.from({ length: 12 }, (_, i) => ({
  id: `w${i + 1}`,
  startDate: day("2026-12-07"),
  label: `W${i + 1}`,
  capacityMinutes: 2400,
}));

const scrollRows: readonly PlannerRow[] = Array.from({ length: 20 }, (_, r) => ({
  id: `p${r + 1}`,
  name: `Person ${r + 1}`,
  subtitle: "Delivery · 40 h",
  cells: Object.fromEntries(
    scrollWeeks.map((w, c) => [w.id, { committedMinutes: ((r + c) % 5) * 480 }]),
  ),
}));

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe("PLT-111 A-15 PlannerGrid sticky scroll clearance (WCAG 2.4.11)", () => {
  it("keeps focused cells clear of the sticky header and sticky name column when navigating", async () => {
    const { container } = render(
      <VultoProvider platform="other">
        <div
          style={{ width: 420, height: 240, display: "flex", flexDirection: "column" }}
        >
          <PlannerGrid
            aria-label="Scrollable planner"
            weeks={scrollWeeks}
            rows={scrollRows}
          />
        </div>
      </VultoProvider>,
    );

    const scroller = container.querySelector(".vps-planner__scroll") as HTMLElement;
    expect(scroller).toBeTruthy();
    scroller.style.maxHeight = "220px";

    const header = container.querySelector(".vps-planner__row--header") as HTMLElement;
    const corner = container.querySelector(".vps-planner__corner") as HTMLElement;
    expect(header).toBeTruthy();
    expect(corner).toBeTruthy();

    const firstCell = screen.getByRole("gridcell", { name: /^Person 1, W1,/ });
    firstCell.focus();
    await userEvent.keyboard("{Control>}{End}{/Control}");

    const lastCell = screen.getByRole("gridcell", { name: /^Person 20, W12,/ });
    expect(document.activeElement).toBe(lastCell);

    // Move back up and left into the middle — this is where sticky overlays cover cells without scroll-margin.
    for (let i = 0; i < 6; i++) {
      await userEvent.keyboard("{ArrowLeft}");
    }
    for (let i = 0; i < 10; i++) {
      await userEvent.keyboard("{ArrowUp}");
    }

    const active = document.activeElement as HTMLElement;
    const activeRect = active.getBoundingClientRect();
    const headerRect = header.getBoundingClientRect();
    const cornerRect = corner.getBoundingClientRect();

    expect(
      activeRect.top,
      `focused cell top (${activeRect.top}) must be >= sticky header bottom (${headerRect.bottom})`,
    ).toBeGreaterThanOrEqual(headerRect.bottom - 1);
    expect(
      activeRect.left,
      `focused cell left (${activeRect.left}) must be >= sticky name column right (${cornerRect.right})`,
    ).toBeGreaterThanOrEqual(cornerRect.right - 1);
  });
});
