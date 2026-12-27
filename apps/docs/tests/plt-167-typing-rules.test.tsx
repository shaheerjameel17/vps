// @vitest-environment jsdom
// MultiSelect and DatePicker type as Combobox and DateRangePicker do
// (Linear PLT-167; ENG-006 §23.2, §23.3).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  DatePicker,
  DateRangePicker,
  MultiSelect,
  type BusinessDate,
  type ComboboxItem,
  type DatePickerProps,
  type DateRange,
  type MultiSelectProps,
} from "@vps/ui";
import { useState } from "react";
import { userEvent } from "storybook/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PLT-167 MultiSelect: the first match", () => {
  const projects: readonly ComboboxItem[] = [
    { id: "atlas", label: "ATL-APP · Atlas rebrand" },
    { id: "beacon", label: "BCN-WEB · Beacon website" },
    { id: "beacon-app", label: "BCN-APP · Beacon mobile" },
  ];

  const input = () =>
    screen.getByRole<HTMLInputElement>("combobox", { name: "Projects" });
  const active = () => {
    const id = input().getAttribute("aria-activedescendant");
    return id ? document.getElementById(id)?.textContent : undefined;
  };
  const type = (value: string) => {
    if (document.activeElement !== input()) input().focus();
    fireEvent.change(input(), { target: { value } });
  };
  const press = (key: string) => fireEvent.keyDown(input(), { key });

  function show(props: Partial<MultiSelectProps> = {}) {
    const onSelectionChange = vi.fn<(keys: Set<string>) => void>();
    render(
      provided(
        <MultiSelect
          label="Projects"
          items={projects}
          onSelectionChange={onSelectionChange}
          {...props}
        />,
      ),
    );
    return onSelectionChange;
  }

  it("is highlighted while filtering, and Enter picks it", async () => {
    const onSelectionChange = show();
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon website"));
    press("Enter");
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["beacon"]));
  });

  it("follows the text, and arrows still move from it", async () => {
    const onSelectionChange = show();
    type("a");
    await waitFor(() => expect(active()).toContain("Atlas"));
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon website"));
    press("ArrowDown");
    await waitFor(() => expect(active()).toContain("Beacon mobile"));
    press("Enter");
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["beacon-app"]));
  });

  it("is never one that is chosen already, so Enter does not remove it", async () => {
    const onSelectionChange = show({ defaultSelectedKeys: new Set(["beacon"]) });
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon mobile"));
    press("Enter");
    expect(onSelectionChange).toHaveBeenLastCalledWith(new Set(["beacon", "beacon-app"]));

    type("BCN-WEB");
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
    expect(active()).toBeUndefined();
  });

  it("leaves the highlight on a chosen item that the arrows reach", async () => {
    const onSelectionChange = show({ defaultSelectedKeys: new Set(["beacon"]) });
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon mobile"));
    press("ArrowUp");
    await waitFor(() => expect(active()).toContain("Beacon website"));
    press("Enter");
    expect(onSelectionChange).toHaveBeenCalledWith(new Set());
  });

  it("skips an item that cannot be chosen", async () => {
    show({
      items: projects.map((item) =>
        item.id === "beacon" ? { ...item, isDisabled: true } : item,
      ),
    });
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon mobile"));
  });

  it("is not highlighted before anything is typed, or while the list is pending", async () => {
    show({ defaultOpen: true });
    await screen.findByRole("listbox");
    expect(active()).toBeUndefined();
    cleanup();

    show({ isPending: true });
    type("BCN");
    await screen.findByRole("listbox");
    expect(active()).toBeUndefined();
  });
});

describe("PLT-167 DatePicker: typed dates", () => {
  type OnChange = (value: BusinessDate | null) => void;
  const date = "2026-12-14" as BusinessDate;
  const yearError = "Enter a year with four digits.";

  const part = (name: string) =>
    screen.getByRole("spinbutton", { name: new RegExp(`^${name}`) });
  const read = () =>
    ["day", "month", "year"].map((name) => part(name).textContent).join(" ");

  function Controlled({ value, onChange, ...props }: DatePickerProps) {
    const [current, setCurrent] = useState<BusinessDate | null>(value ?? null);
    return (
      <DatePicker
        {...props}
        value={current}
        onChange={(next) => {
          setCurrent(next);
          onChange?.(next);
        }}
      />
    );
  }

  /** Each case holds for a field that keeps its own date and for one that the app controls. */
  const kinds = [
    {
      kind: "uncontrolled",
      field: (initial: BusinessDate | null, props: Partial<DatePickerProps>) => (
        <DatePicker label="Due date" defaultValue={initial} {...props} />
      ),
    },
    {
      kind: "controlled",
      field: (initial: BusinessDate | null, props: Partial<DatePickerProps>) => (
        <Controlled label="Due date" value={initial} {...props} />
      ),
    },
  ];

  describe.each(kinds)("$kind", ({ field }) => {
    function show(initial: BusinessDate | null, props: Partial<DatePickerProps> = {}) {
      const onChange = vi.fn<OnChange>();
      render(provided(field(initial, { onChange, ...props })));
      return { onChange, user: userEvent.setup() };
    }

    it("reports a date typed into an empty field once, when it is whole", async () => {
      const { onChange, user } = show(null);
      await user.click(part("day"));
      await user.keyboard("0401202");
      expect(onChange).not.toHaveBeenCalled();
      await user.keyboard("7");
      expect(onChange.mock.calls).toEqual([["2027-01-04"]]);
      await user.tab();
      await user.tab();
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(read()).toBe("04 01 2027");
    });

    it("reports a new year in a filled field once", async () => {
      const { onChange, user } = show(date);
      await user.click(part("year"));
      await user.keyboard("2031");
      expect(onChange.mock.calls).toEqual([["2031-12-14"]]);
    });

    it("shows the four-digit error for a half-typed year, and does not report it", async () => {
      const { onChange, user } = show(date);
      await user.click(part("year"));
      await user.keyboard("202");
      await user.tab();
      await user.tab();
      expect(await screen.findByText(yearError)).toBeTruthy();
      expect(onChange).not.toHaveBeenCalled();
      expect(read()).toBe("14 12 202");

      await user.click(part("year"));
      await user.keyboard("2027");
      await user.tab();
      await user.tab();
      expect(onChange.mock.calls).toEqual([["2027-12-14"]]);
      await waitFor(() => expect(screen.queryByText(yearError)).toBeNull());
    });

    it("reports null when the field is left with a part missing, not before", async () => {
      const { onChange, user } = show("2026-12-04" as BusinessDate);
      await user.click(part("day"));
      await user.keyboard("{Backspace}");
      expect(part("day").textContent).toBe("dd");
      expect(onChange).not.toHaveBeenCalled();
      await user.tab();
      await user.tab();
      expect(onChange).not.toHaveBeenCalled();
      await user.tab();
      await user.tab();
      expect(onChange.mock.calls).toEqual([[null]]);
    });

    it("reports null once when the whole field is cleared and left", async () => {
      const { onChange, user } = show(date);
      for (const name of ["year", "month", "day"]) {
        await user.click(part(name));
        await user.keyboard("{Backspace}{Backspace}{Backspace}{Backspace}");
      }
      expect(onChange).not.toHaveBeenCalled();
      await user.click(document.body);
      expect(onChange.mock.calls).toEqual([[null]]);
    });

    it("fills in again when the same date is chosen in the calendar", async () => {
      const { onChange, user } = show("2026-12-04" as BusinessDate);
      await user.click(part("day"));
      await user.keyboard("{Backspace}");
      expect(read()).toBe("dd 12 2026");
      await user.click(screen.getByRole("button", { name: /Choose date/ }));
      await user.click(await screen.findByRole("button", { name: /\b4 December 2026/ }));
      await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
      expect(read()).toBe("04 12 2026");
      await user.click(document.body);
      expect(read()).toBe("04 12 2026");
      expect(onChange).not.toHaveBeenCalled();
    });

    it("reports nothing when an empty field is left half filled", async () => {
      const { onChange, user } = show(null);
      await user.click(part("day"));
      await user.keyboard("04");
      await user.click(document.body);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("asks validate about whole dates only", async () => {
      const validate = vi.fn((value: BusinessDate | null) =>
        value === "2027-12-14" ? "Not that day." : undefined,
      );
      const { user } = show(date, { validate });
      await user.click(part("year"));
      await user.keyboard("2027");
      await user.tab();
      await user.tab();
      expect(await screen.findByText("Not that day.")).toBeTruthy();
      for (const [value] of validate.mock.calls)
        expect(value === null || value >= "1000-01-01").toBe(true);
    });
  });

  it("follows a value that the app sets while a year is half typed", async () => {
    const onChange = vi.fn<OnChange>();
    const field = (value: BusinessDate | null) =>
      provided(<DatePicker label="Due date" value={value} onChange={onChange} />);
    const { rerender } = render(field(date));
    const user = userEvent.setup();
    await user.click(part("year"));
    await user.keyboard("202");
    rerender(field("2027-03-05" as BusinessDate));
    expect(read()).toBe("05 03 2027");
    rerender(field(null));
    await user.click(document.body);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports nothing on a walk through a field whose value is not a date", async () => {
    const onChange = vi.fn<OnChange>();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      provided(
        <DatePicker
          label="Due date"
          value={"soon" as BusinessDate}
          onChange={onChange}
        />,
      ),
    );
    const user = userEvent.setup();
    await user.click(part("day"));
    await user.click(document.body);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("goes back to its first date when its form is reset", async () => {
    const onChange = vi.fn<OnChange>();
    render(
      provided(
        <form aria-label="Task">
          <DatePicker
            label="Due date"
            name="due"
            defaultValue={date}
            onChange={onChange}
          />
          <button type="reset">Reset</button>
        </form>,
      ),
    );
    const user = userEvent.setup();
    const sent = () => new FormData(screen.getByRole<HTMLFormElement>("form")).get("due");
    await user.click(part("year"));
    await user.keyboard("2027");
    expect(sent()).toBe("2027-12-14");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(sent()).toBe(date));
    expect(onChange).toHaveBeenLastCalledWith(date);
  });

  it("empties when its form is reset and it began empty", async () => {
    const onChange = vi.fn<OnChange>();
    render(
      provided(
        <form aria-label="Task">
          <DatePicker label="Due date" name="due" onChange={onChange} />
          <button type="reset">Reset</button>
        </form>,
      ),
    );
    const user = userEvent.setup();
    await user.click(part("day"));
    await user.keyboard("04012027");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(null));
    expect(new FormData(screen.getByRole<HTMLFormElement>("form")).get("due")).toBe("");
  });
});

describe("PLT-167 DateRangePicker: the same range chosen again", () => {
  const range = { start: "2026-12-04", end: "2026-12-09" } as DateRange;

  function Controlled({ onChange }: { onChange: (value: DateRange | null) => void }) {
    const [value, setValue] = useState<DateRange | null>(range);
    return (
      <DateRangePicker
        label="Dates"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    );
  }

  it.each(["uncontrolled", "controlled"])("fills in again, %s", async (kind) => {
    const onChange = vi.fn<(value: DateRange | null) => void>();
    render(
      provided(
        kind === "controlled" ? (
          <Controlled onChange={onChange} />
        ) : (
          <DateRangePicker label="Dates" defaultValue={range} onChange={onChange} />
        ),
      ),
    );
    const user = userEvent.setup();
    const read = () =>
      screen.getAllByRole("spinbutton").map((segment) => segment.textContent);
    const [startDay] = screen.getAllByRole("spinbutton");
    if (!startDay) throw new Error("The field has no parts.");
    await user.click(startDay);
    await user.keyboard("{Backspace}");
    expect(read()).toEqual(["dd", "12", "2026", "09", "12", "2026"]);
    await user.click(screen.getByRole("button", { name: /Choose date range/ }));
    await user.click(await screen.findByRole("button", { name: /\b4 December 2026/ }));
    await user.click(screen.getByRole("button", { name: /\b9 December 2026/ }));
    await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
    expect(read()).toEqual(["04", "12", "2026", "09", "12", "2026"]);
    await user.click(document.body);
    expect(read()).toEqual(["04", "12", "2026", "09", "12", "2026"]);
    expect(onChange).not.toHaveBeenCalled();
  });
});
