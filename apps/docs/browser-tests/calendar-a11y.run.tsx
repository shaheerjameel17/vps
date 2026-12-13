// Real-browser target-size regression tests for PLT-107 (audit finding A-22; WCAG 2.5.8):
// Every interactive target in DatePicker and DateRangePicker (trigger, calendar nav buttons,
// day cells, and presets) must be at least 24 x 24 px in both Compact and Comfortable densities.
import { cleanup, render, screen, within } from "@testing-library/react";
import {
  DatePicker,
  DateRangePicker,
  VultoProvider,
  parseBusinessDate,
  type BusinessDate,
  type DateRangePreset,
} from "@vps/ui";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";

function day(value: string): BusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) throw new Error(`Invalid test date: ${value}`);
  return parsed;
}

const sampleDate = day("2026-12-14");
const samplePresets: readonly DateRangePreset[] = [
  {
    id: "this-week",
    label: "This week",
    range: { start: day("2026-12-14"), end: day("2026-12-20") },
  },
  {
    id: "next-week",
    label: "Next week",
    range: { start: day("2026-12-21"), end: day("2026-12-27") },
  },
];

function expectMinTargetSize(element: Element, label: string) {
  const rect = element.getBoundingClientRect();
  expect(rect.width, `${label} width (${rect.width}px)`).toBeGreaterThanOrEqual(24);
  expect(rect.height, `${label} height (${rect.height}px)`).toBeGreaterThanOrEqual(24);
}

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  document.documentElement.removeAttribute("data-density");
});

describe("PLT-107 calendar target size >= 24 px (WCAG 2.5.8)", () => {
  for (const density of ["compact", "comfortable"] as const) {
    for (const size of ["sm", "md"] as const) {
      it(`DatePicker (${size}, ${density}) meets 24 px minimum on trigger, nav, and cells`, async () => {
        document.documentElement.setAttribute("data-density", density);
        render(
          <VultoProvider today={sampleDate}>
            <DatePicker
              label="Due date"
              size={size}
              defaultValue={sampleDate}
              holidays={[{ date: day("2026-12-25"), label: "Christmas Day" }]}
            />
          </VultoProvider>,
        );

        const trigger = screen.getByRole("button", { name: /Choose date/ });
        expectMinTargetSize(trigger, `DatePicker(${size}, ${density}) trigger`);

        await userEvent.click(trigger);
        const grid = await within(document.body).findByRole("grid");
        const prevNav = within(document.body).getByRole("button", {
          name: "Previous month",
        });
        const nextNav = within(document.body).getByRole("button", { name: "Next month" });
        expectMinTargetSize(prevNav, `DatePicker(${size}, ${density}) prev nav`);
        expectMinTargetSize(nextNav, `DatePicker(${size}, ${density}) next nav`);

        const cells = grid.querySelectorAll('.vps-calendar__cell[role="button"]');
        expect(cells.length).toBeGreaterThan(0);
        for (const cell of cells) {
          expectMinTargetSize(cell, `DatePicker(${size}, ${density}) day cell`);
        }
      });

      it(`DateRangePicker (${size}, ${density}) meets 24 px minimum on trigger, presets, nav, and cells`, async () => {
        document.documentElement.setAttribute("data-density", density);
        render(
          <VultoProvider today={sampleDate}>
            <DateRangePicker
              label="Allocation"
              size={size}
              defaultValue={{ start: day("2026-12-14"), end: day("2026-12-18") }}
              presets={samplePresets}
            />
          </VultoProvider>,
        );

        const trigger = screen.getByRole("button", { name: /Choose date range/ });
        expectMinTargetSize(trigger, `DateRangePicker(${size}, ${density}) trigger`);

        await userEvent.click(trigger);
        const grid = await within(document.body).findByRole("grid");
        const prevNav = within(document.body).getByRole("button", {
          name: "Previous month",
        });
        const nextNav = within(document.body).getByRole("button", { name: "Next month" });
        expectMinTargetSize(prevNav, `DateRangePicker(${size}, ${density}) prev nav`);
        expectMinTargetSize(nextNav, `DateRangePicker(${size}, ${density}) next nav`);

        const presets = document.body.querySelectorAll(".vps-date-range-picker__preset");
        expect(presets.length).toBe(2);
        for (const preset of presets) {
          expectMinTargetSize(preset, `DateRangePicker(${size}, ${density}) preset`);
        }

        const cells = grid.querySelectorAll('.vps-calendar__cell[role="button"]');
        expect(cells.length).toBeGreaterThan(0);
        for (const cell of cells) {
          expectMinTargetSize(cell, `DateRangePicker(${size}, ${density}) day cell`);
        }
      });
    }
  }
});

describe("PLT-123 B-06 calendar day cell accessible names (localized, no SR span)", () => {
  it("announces today, holiday, non-working day, selected, and unavailable in en-US", async () => {
    render(
      <VultoProvider locale="en-US" today={day("2026-12-15")}>
        <DatePicker
          label="Due date"
          defaultOpen
          defaultValue={day("2026-12-14")}
          holidays={[
            day("2026-12-24"),
            { date: day("2026-12-25"), label: "Christmas Day" },
          ]}
          isNonWorkingDay={(d) => d === "2026-12-19"}
          isDateUnavailable={(d) => d === "2026-12-17"}
        />
      </VultoProvider>,
    );

    const grid = await within(document.body).findByRole("grid");
    expect(grid.querySelector(".vps-calendar__sr")).toBeNull();

    const selected = within(grid).getByRole("button", { name: /December 14, 2026/ });
    expect(selected.getAttribute("aria-label")).toBe(
      "Monday, December 14, 2026 selected",
    );

    const today = within(grid).getByRole("button", { name: /December 15, 2026/ });
    expect(today.getAttribute("aria-label")).toBe("Tuesday, December 15, 2026, today");

    const unavailable = within(grid).getByRole("button", { name: /December 17, 2026/ });
    expect(unavailable.getAttribute("aria-label")).toBe(
      "Thursday, December 17, 2026, unavailable",
    );

    const nonWorking = within(grid).getByRole("button", { name: /December 19, 2026/ });
    expect(nonWorking.getAttribute("aria-label")).toBe(
      "Saturday, December 19, 2026, non-working day",
    );

    const unnamedHoliday = within(grid).getByRole("button", {
      name: /December 24, 2026/,
    });
    expect(unnamedHoliday.getAttribute("aria-label")).toBe(
      "Thursday, December 24, 2026, holiday",
    );

    const namedHoliday = within(grid).getByRole("button", { name: /December 25, 2026/ });
    expect(namedHoliday.getAttribute("aria-label")).toBe(
      "Friday, December 25, 2026, Christmas Day, holiday",
    );
  });

  it("announces today, holiday, non-working day, selected, and unavailable in de-DE", async () => {
    render(
      <VultoProvider locale="de-DE" today={day("2026-12-15")}>
        <DatePicker
          label="Fälligkeitsdatum"
          defaultOpen
          defaultValue={day("2026-12-14")}
          holidays={[
            day("2026-12-24"),
            { date: day("2026-12-25"), label: "Weihnachten" },
          ]}
          isNonWorkingDay={(d) => d === "2026-12-19"}
          isDateUnavailable={(d) => d === "2026-12-17"}
        />
      </VultoProvider>,
    );

    const grid = await within(document.body).findByRole("grid");
    expect(grid.querySelector(".vps-calendar__sr")).toBeNull();

    const selected = within(grid).getByRole("button", { name: /14\. Dezember 2026/ });
    expect(selected.getAttribute("aria-label")).toBe(
      "Montag, 14. Dezember 2026 ausgewählt",
    );

    const today = within(grid).getByRole("button", { name: /15\. Dezember 2026/ });
    expect(today.getAttribute("aria-label")).toBe("Dienstag, 15. Dezember 2026, heute");

    const unavailable = within(grid).getByRole("button", {
      name: /17\. Dezember 2026/,
    });
    expect(unavailable.getAttribute("aria-label")).toBe(
      "Donnerstag, 17. Dezember 2026, nicht verfügbar",
    );

    const nonWorking = within(grid).getByRole("button", { name: /19\. Dezember 2026/ });
    expect(nonWorking.getAttribute("aria-label")).toBe(
      "Samstag, 19. Dezember 2026, arbeitsfreier Tag",
    );

    const unnamedHoliday = within(grid).getByRole("button", {
      name: /24\. Dezember 2026/,
    });
    expect(unnamedHoliday.getAttribute("aria-label")).toBe(
      "Donnerstag, 24. Dezember 2026, Feiertag",
    );

    const namedHoliday = within(grid).getByRole("button", {
      name: /25\. Dezember 2026/,
    });
    expect(namedHoliday.getAttribute("aria-label")).toBe(
      "Freitag, 25. Dezember 2026, Weihnachten, Feiertag",
    );
  });
});
