// @vitest-environment jsdom
// Component tests for DurationField, SegmentedControl, and PercentSlider (Linear PLT-97).
import {
  CalendarRange,
  DurationField,
  FolderKanban,
  ListTodo,
  PercentSlider,
  SegmentedControl,
} from "@vps/ui";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

const sheets = import.meta.glob("../../../packages/ui/src/components/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const sheet = (name: string) => {
  const found = Object.entries(sheets).find(([path]) => path.endsWith(`/${name}`));
  if (!found) throw new Error(`Missing stylesheet: ${name}`);
  return found[1];
};

describe("PLT-97 DurationField", () => {
  it("formats initial value with shared formatDuration", () => {
    const html = renderToStaticMarkup(
      provided(<DurationField label="Estimate" defaultValue={90} />),
    );
    expect(html).toContain('value="1 h 30 m"');
    expect(html).toContain("Estimate");
  });

  it("parses input on blur, calls onChange with integer minutes, and formats display", () => {
    const onChange = vi.fn();
    render(provided(<DurationField label="Estimate" onChange={onChange} />));
    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "1.5" } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(90);
    expect(input.value).toBe("1 h 30 m");
  });

  it("shows clear error text and preserves typed text for unparseable input", () => {
    const onChange = vi.fn();
    render(provided(<DurationField label="Estimate" onChange={onChange} />));
    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "-10m" } });
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.value).toBe("-10m");
    expect(screen.getByText(/1:30, 1\.5, or 90m/)).toBeDefined();
  });

  it("enforces min and max bounds in integer minutes", () => {
    const onChange = vi.fn();
    render(
      provided(<DurationField label="Estimate" min={30} max={120} onChange={onChange} />),
    );
    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "15m" } });
    fireEvent.blur(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/Enter at least 30 m/)).toBeDefined();

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "3h" } });
    fireEvent.blur(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/Enter at most 2 h/)).toBeDefined();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("clears to null when emptied if not required", () => {
    const onChange = vi.fn();
    render(
      provided(<DurationField label="Estimate" defaultValue={60} onChange={onChange} />),
    );
    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(null);
    expect(input.value).toBe("");
  });
});

describe("PLT-97 SegmentedControl", () => {
  const items = [
    { id: "list", label: "List", icon: ListTodo },
    { id: "board", label: "Board", icon: FolderKanban },
    { id: "timeline", label: "Timeline", icon: CalendarRange },
  ] as const;

  it("renders radiogroup with aria-label and size attribute", () => {
    const html = renderToStaticMarkup(
      provided(
        <SegmentedControl
          aria-label="Layout"
          items={items}
          defaultSelectedKey="list"
          size="md"
        />,
      ),
    );
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Layout"');
    expect(html).toContain('data-size="md"');
    expect(html).toContain("List");
    expect(html).toContain("Board");
    expect(html).toContain("Timeline");
  });

  it("supports Home and End to move and select", () => {
    const onSelectionChange = vi.fn();
    render(
      provided(
        <SegmentedControl
          aria-label="Layout"
          items={items}
          defaultSelectedKey="list"
          onSelectionChange={onSelectionChange}
        />,
      ),
    );

    const list = screen.getByRole("radio", { name: "List" }) as HTMLInputElement;
    const timeline = screen.getByRole("radio", { name: "Timeline" }) as HTMLInputElement;

    list.focus();
    fireEvent.keyDown(list, { key: "End" });
    expect(timeline.checked).toBe(true);
    expect(onSelectionChange).toHaveBeenCalledWith("timeline");

    fireEvent.keyDown(timeline, { key: "Home" });
    expect(list.checked).toBe(true);
    expect(onSelectionChange).toHaveBeenCalledWith("list");
  });
});

describe("PLT-97 PercentSlider", () => {
  it("renders slider, live output readout, and supports disabled state", () => {
    const html = renderToStaticMarkup(
      provided(<PercentSlider label="Allocation" defaultValue={40} isDisabled />),
    );
    expect(html).toContain('type="range"');
    expect(html).toContain("<output");
    // The slider announces its own value, so the readout stays quiet (PLT-118).
    expect(html).toContain('aria-live="off"');
    expect(html).toMatch(/aria-valuetext="\d+%"/);
    expect(html).toContain("40%");
    expect(html).toContain('data-disabled="true"');
  });

  it("steps by 1 with arrows, 10 with PageUp/PageDown, and jumps with Home/End", () => {
    const onChange = vi.fn();
    const onChangeEnd = vi.fn();
    const { container } = render(
      provided(
        <PercentSlider
          label="Allocation"
          defaultValue={50}
          onChange={onChange}
          onChangeEnd={onChangeEnd}
        />,
      ),
    );

    const slider = screen.getByRole("slider", { name: "Allocation" }) as HTMLInputElement;
    const output = container.querySelector("output");
    expect(output).not.toBeNull();

    slider.focus();
    expect(output?.textContent).toBe("50%");

    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider.value).toBe("51");
    expect(output?.textContent).toBe("51%");

    fireEvent.keyDown(slider, { key: "PageUp" });
    expect(slider.value).toBe("61");
    expect(output?.textContent).toBe("61%");

    fireEvent.keyDown(slider, { key: "PageDown" });
    expect(slider.value).toBe("51");

    fireEvent.keyDown(slider, { key: "End" });
    expect(slider.value).toBe("100");
    expect(output?.textContent).toBe("100%");

    fireEvent.keyDown(slider, { key: "Home" });
    expect(slider.value).toBe("0");
    expect(output?.textContent).toBe("0%");
    expect(onChange).toHaveBeenCalled();
    expect(onChangeEnd).toHaveBeenCalled();
  });
});

describe("PLT-97 CSS logical properties", () => {
  it("uses logical properties only across all three new stylesheets", () => {
    for (const name of [
      "DurationField.css",
      "SegmentedControl.css",
      "PercentSlider.css",
    ]) {
      const css = sheet(name);
      expect(css, name).not.toMatch(
        /\b(left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right)\b/,
      );
    }
  });
});
