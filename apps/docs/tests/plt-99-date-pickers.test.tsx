// @vitest-environment jsdom
// DatePicker and DateRangePicker tests (Linear ENG-006 §6, §8, §19.4, §19.7; DOM-006;
// ADR-013; PLT-99). Covers parsing, range ordering, min/max clamping, Monday start,
// holiday/non-working cues, unavailable dates, presets, and modal-layer behaviour.
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  DatePicker,
  DateRangePicker,
  Dialog,
  PeekPanel,
  parseBusinessDate,
  type BusinessDate,
  type DateRangePreset,
} from "@vps/ui";
import {
  buildHolidayMap,
  clampBusinessDate,
  fromCalendarDate,
  orderDateRange,
  toCalendarDate,
} from "@vps/ui/internal";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

function day(value: string): BusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) throw new Error(`Invalid test date: ${value}`);
  return parsed;
}

describe("PLT-99 date helpers (DOM-006, ENG-006 §19.7)", () => {
  it("parses valid BusinessDate values and returns null on invalid input without throwing", () => {
    const cal = toCalendarDate(day("2026-12-14"));
    expect(cal?.year).toBe(2026);
    expect(cal?.month).toBe(12);
    expect(cal?.day).toBe(14);
    expect(fromCalendarDate(cal)).toBe("2026-12-14");

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(toCalendarDate("not-a-date" as BusinessDate)).toBeNull();
    expect(toCalendarDate("2026-02-30" as BusinessDate)).toBeNull();
    expect(toCalendarDate(null)).toBeNull();
    expect(toCalendarDate(undefined)).toBeNull();
    warn.mockRestore();
  });

  it("orders DateRange so start <= end and rejects invalid ranges", () => {
    expect(orderDateRange({ start: day("2026-12-20"), end: day("2026-12-10") })).toEqual({
      start: "2026-12-10",
      end: "2026-12-20",
    });
    expect(orderDateRange({ start: day("2026-12-14"), end: day("2026-12-14") })).toEqual({
      start: "2026-12-14",
      end: "2026-12-14",
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(
      orderDateRange({
        start: "invalid" as BusinessDate,
        end: day("2026-12-14"),
      }),
    ).toBeNull();
    warn.mockRestore();
  });

  it("clamps BusinessDate values to min and max bounds", () => {
    const min = day("2026-12-05");
    const max = day("2026-12-20");
    expect(clampBusinessDate(day("2026-12-01"), min, max)).toBe("2026-12-05");
    expect(clampBusinessDate(day("2026-12-25"), min, max)).toBe("2026-12-20");
    expect(clampBusinessDate(day("2026-12-12"), min, max)).toBe("2026-12-12");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(clampBusinessDate("bad" as BusinessDate, min, max)).toBeNull();
    warn.mockRestore();
  });

  it("normalizes holiday entries safely", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const map = buildHolidayMap([
      day("2026-12-25"),
      { date: day("2026-12-16"), label: "Company closure" },
      "bad-date" as BusinessDate,
    ]);
    expect(map.get("2026-12-25")).toBe("Holiday");
    expect(map.get("2026-12-16")).toBe("Company closure");
    expect(map.size).toBe(2);
    warn.mockRestore();
  });
});

describe("PLT-99 DatePicker", () => {
  it("starts the week on Monday even when VultoProvider sets en-US", async () => {
    render(
      provided(
        <DatePicker label="Due date" defaultOpen defaultValue={day("2026-12-14")} />,
        { locale: "en-US", today: day("2026-12-14") },
      ),
    );
    const grid = await screen.findByRole("grid");
    const headers = [...grid.querySelectorAll("thead th")];
    expect(headers).toHaveLength(7);
    expect(headers[0]?.textContent).toMatch(/^M/i);
    expect(headers[6]?.textContent).toMatch(/^S/i);
    const firstCell = grid.querySelector(
      'tbody tr:first-child td:first-child [role="button"]',
    );
    expect(firstCell?.getAttribute("aria-label")).toMatch(/^Monday,/);
  });

  it("marks holidays and non-working days with a non-colour cue and accessible description", async () => {
    render(
      provided(
        <DatePicker
          label="Due date"
          defaultOpen
          defaultValue={day("2026-12-14")}
          holidays={[{ date: day("2026-12-16"), label: "Company closure" }]}
          isNonWorkingDay={(d) => d === "2026-12-19"}
        />,
        { locale: "en-GB", today: day("2026-12-14") },
      ),
    );
    const grid = await screen.findByRole("grid");
    const holidayCell = within(grid).getByRole("button", { name: /16 December 2026/i });
    expect(holidayCell.getAttribute("aria-label")).toMatch(
      /16 December 2026, Company closure, holiday$/i,
    );
    expect(holidayCell.hasAttribute("data-holiday")).toBe(true);
    expect(
      holidayCell.querySelector('.vps-calendar__cue[data-kind="holiday"]'),
    ).not.toBeNull();
    expect(holidayCell.querySelector(".vps-calendar__sr")).toBeNull();

    const nonWorkingCell = within(grid).getByRole("button", {
      name: /19 December 2026/i,
    });
    expect(nonWorkingCell.getAttribute("aria-label")).toMatch(
      /19 December 2026, non-working day$/i,
    );
    expect(nonWorkingCell.hasAttribute("data-non-working")).toBe(true);
    expect(
      nonWorkingCell.querySelector('.vps-calendar__cue[data-kind="non-working"]'),
    ).not.toBeNull();
    expect(nonWorkingCell.querySelector(".vps-calendar__sr")).toBeNull();
  });

  it("marks VultoProvider today and disables unavailable dates", async () => {
    const onChange = vi.fn();
    render(
      provided(
        <DatePicker
          label="Due date"
          defaultOpen
          defaultValue={day("2026-12-14")}
          isDateUnavailable={(d) => d === "2026-12-17"}
          onChange={onChange}
        />,
        { locale: "en-GB", today: day("2026-12-15") },
      ),
    );
    const grid = await screen.findByRole("grid");
    const todayCell = within(grid).getByRole("button", { name: /15 December 2026/i });
    expect(todayCell.hasAttribute("data-vulto-today")).toBe(true);
    expect(todayCell.getAttribute("aria-label")).toMatch(/today/i);

    const selectedCell = within(grid).getByRole("button", { name: /14 December 2026/i });
    expect(selectedCell.getAttribute("aria-label")).toMatch(/selected/i);

    const unavailableCell = within(grid).getByRole("button", {
      name: /17 December 2026/i,
    });
    expect(unavailableCell.getAttribute("aria-disabled")).toBe("true");
    expect(unavailableCell.getAttribute("aria-label")).toMatch(/unavailable/i);
    fireEvent.click(unavailableCell);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("never throws on invalid value and renders error message when invalid", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      provided(
        <DatePicker
          label="Due date"
          value={"bad-date" as BusinessDate}
          isInvalid
          errorMessage="Enter a valid date."
          size="sm"
        />,
      ),
    );
    expect(screen.getByText("Enter a valid date.")).toBeTruthy();
    warn.mockRestore();
  });

  it("closes an open DatePicker popover when a modal Dialog opens, and works inside Dialog and PeekPanel", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const { rerender } = render(
      provided(
        <>
          <DatePicker label="Page date" defaultOpen defaultValue={day("2026-12-14")} />
          <Dialog isOpen={false} onOpenChange={() => {}} title="Modal">
            <p>Body</p>
          </Dialog>
        </>,
      ),
    );
    expect(await screen.findByRole("grid")).toBeTruthy();

    rerender(
      provided(
        <>
          <DatePicker label="Page date" defaultOpen defaultValue={day("2026-12-14")} />
          <Dialog isOpen={true} onOpenChange={() => {}} title="Modal">
            <DatePicker label="Dialog date" defaultValue={day("2026-12-14")} />
          </Dialog>
        </>,
      ),
    );

    await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());

    const dialogTrigger = screen.getByRole("button", { name: /Choose date Dialog date/ });
    fireEvent.click(dialogTrigger);
    expect(await screen.findByRole("grid")).toBeTruthy();

    rerender(
      provided(
        <PeekPanel isOpen onOpenChange={() => {}} breadcrumb={[{ label: "Task" }]}>
          <DatePicker label="Peek date" defaultValue={day("2026-12-14")} />
        </PeekPanel>,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Choose date Peek date/ }));
    expect(await screen.findByRole("grid")).toBeTruthy();
  });
});

describe("PLT-99 DateRangePicker", () => {
  it("selects a preset range, calls onChange with BusinessDate pair, and closes popover", async () => {
    const onChange = vi.fn();
    const presets: DateRangePreset[] = [
      {
        id: "week-1",
        label: "This week",
        range: { start: day("2026-12-14"), end: day("2026-12-20") },
      },
      {
        id: "week-2",
        label: "Next week",
        range: { start: day("2026-12-21"), end: day("2026-12-27") },
      },
    ];

    render(
      provided(
        <DateRangePicker
          label="Allocation"
          defaultOpen
          defaultValue={{ start: day("2026-12-14"), end: day("2026-12-20") }}
          presets={presets}
          onChange={onChange}
        />,
      ),
    );

    const nextWeek = await screen.findByRole("button", { name: "Next week" });
    fireEvent.click(nextWeek);
    expect(onChange).toHaveBeenCalledWith({
      start: "2026-12-21",
      end: "2026-12-27",
    });
    await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
  });

  it("announces unnamed holidays with fallback 'holiday' and named holidays in DateRangePicker", async () => {
    render(
      provided(
        <DateRangePicker
          label="Allocation"
          defaultOpen
          defaultValue={{ start: day("2026-12-14"), end: day("2026-12-18") }}
          holidays={[
            day("2026-12-24"),
            { date: day("2026-12-25"), label: "Christmas Day" },
          ]}
          isNonWorkingDay={(d) => d === "2026-12-19"}
        />,
        { locale: "en-GB", today: day("2026-12-15") },
      ),
    );
    const grid = await screen.findByRole("grid");
    const unnamedHoliday = within(grid).getByRole("button", {
      name: /24 December 2026, holiday/i,
    });
    expect(unnamedHoliday.getAttribute("aria-label")).toBe(
      "Thursday, 24 December 2026, holiday",
    );
    expect(unnamedHoliday.querySelector(".vps-calendar__sr")).toBeNull();

    const christmas = within(grid).getByRole("button", {
      name: /25 December 2026, Christmas Day, holiday/i,
    });
    expect(christmas.getAttribute("aria-label")).toBe(
      "Friday, 25 December 2026, Christmas Day, holiday",
    );

    const nonWorking = within(grid).getByRole("button", {
      name: /19 December 2026, non-working day/i,
    });
    expect(nonWorking.getAttribute("aria-label")).toBe(
      "Saturday, 19 December 2026, non-working day",
    );
  });

  it("disables presets partly or wholly outside minValue/maxValue without clamping", async () => {
    const onChange = vi.fn();
    const presets: DateRangePreset[] = [
      {
        id: "before-min",
        label: "Early December",
        range: { start: day("2026-12-01"), end: day("2026-12-10") },
      },
      {
        id: "in-bounds",
        label: "Mid December",
        range: { start: day("2026-12-14"), end: day("2026-12-18") },
      },
      {
        id: "after-max",
        label: "Late December",
        range: { start: day("2026-12-18"), end: day("2026-12-27") },
      },
    ];

    render(
      provided(
        <DateRangePicker
          label="Allocation"
          defaultOpen
          placeholder="2026-12-14"
          minValue={day("2026-12-07")}
          maxValue={day("2026-12-23")}
          presets={presets}
          onChange={onChange}
        />,
      ),
    );

    const earlyBtn = await screen.findByRole("button", { name: "Early December" });
    const midBtn = screen.getByRole("button", { name: "Mid December" });
    const lateBtn = screen.getByRole("button", { name: "Late December" });

    expect(earlyBtn.getAttribute("aria-disabled")).toBe("true");
    expect(earlyBtn.hasAttribute("data-disabled")).toBe(true);
    expect(lateBtn.getAttribute("aria-disabled")).toBe("true");
    expect(lateBtn.hasAttribute("data-disabled")).toBe(true);
    expect(midBtn.getAttribute("aria-disabled")).toBeNull();

    fireEvent.click(earlyBtn);
    fireEvent.click(lateBtn);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("grid")).toBeTruthy();

    fireEvent.click(midBtn);
    expect(onChange).toHaveBeenCalledWith({
      start: "2026-12-14",
      end: "2026-12-18",
    });
    await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
  });
});
