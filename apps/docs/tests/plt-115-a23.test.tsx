// @vitest-environment jsdom
// A-23 form integration and validation parity tests (Linear PLT-115, ENG-006 §19.7).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DurationField, PercentSlider, SegmentedControl } from "@vps/ui";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

describe("PLT-115 A-23 DurationField form data and controlled value", () => {
  it("submits canonical integer minutes via a hidden input while visible text is display only", () => {
    render(
      provided(
        <form data-testid="form">
          <DurationField label="Estimate" name="estimateMinutes" defaultValue={90} />
        </form>,
      ),
    );
    const input = screen.getByLabelText("Estimate") as HTMLInputElement;
    expect(input.value).toBe("1 h 30 m");
    expect(input.hasAttribute("name")).toBe(false);

    const form = screen.getByTestId("form") as HTMLFormElement;
    const data = new FormData(form);
    expect(data.get("estimateMinutes")).toBe("90");

    // Edit and blur updates the canonical hidden value.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "2:15" } });
    fireEvent.blur(input);
    expect(input.value).toBe("2 h 15 m");
    expect(new FormData(form).get("estimateMinutes")).toBe("135");

    // Clearing submits an empty string.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(new FormData(form).get("estimateMinutes")).toBe("");
  });

  it("does not drift from a controlled value when the parent rejects or clamps an edit", () => {
    const onChange = vi.fn();
    render(
      provided(
        <DurationField
          label="Budget"
          value={60}
          onChange={onChange}
          name="budgetMinutes"
        />,
      ),
    );
    const input = screen.getByLabelText("Budget") as HTMLInputElement;
    expect(input.value).toBe("1 h");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "2h" } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(120);
    // Parent kept value at 60, so displayed text must revert to "1 h".
    expect(input.value).toBe("1 h");
  });

  it("renders and announces isInvalid, errorMessage, and validate on DurationField", () => {
    const validate = vi.fn((minutes: number | null) =>
      minutes !== null && minutes % 15 !== 0 ? "Use 15-minute increments." : true,
    );
    const { rerender } = render(
      provided(
        <DurationField
          label="Logged"
          defaultValue={60}
          validate={validate}
          isInvalid
          errorMessage="Duration is required."
        />,
      ),
    );
    const input = screen.getByLabelText("Logged");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Duration is required.")).toBeTruthy();

    rerender(provided(<DurationField label="Logged" value={20} validate={validate} />));
    expect(validate).toHaveBeenCalledWith(20);
    expect(screen.getByLabelText("Logged").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Use 15-minute increments.")).toBeTruthy();
  });
});

describe("PLT-115 A-23 PercentSlider validation parity", () => {
  it("renders and announces isInvalid and errorMessage", () => {
    render(
      provided(
        <PercentSlider
          label="Allocation"
          defaultValue={50}
          isInvalid
          errorMessage="Exceeds team capacity."
        />,
      ),
    );
    const slider = screen.getByRole("slider", { name: "Allocation" });
    expect(slider.getAttribute("aria-invalid")).toBe("true");
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Exceeds team capacity.");
    expect(slider.getAttribute("aria-describedby")).toBe(alert.id);
    expect(slider.closest(".vps-percent-slider")?.hasAttribute("data-invalid")).toBe(
      true,
    );
  });

  it("runs validate on the numeric value and toggles error message", () => {
    function ControlledSlider() {
      const [val, setVal] = useState(100);
      return (
        <>
          <PercentSlider
            label="Load"
            value={val}
            onChange={setVal}
            validate={(v) => (v > 80 ? "Keep allocation at 80% or below." : true)}
          />
          <button type="button" onClick={() => setVal(60)}>
            Set 60
          </button>
        </>
      );
    }
    render(provided(<ControlledSlider />));
    expect(screen.getByRole("alert").textContent).toContain(
      "Keep allocation at 80% or below.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Set 60" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole("slider", { name: "Load" }).getAttribute("aria-invalid"),
    ).toBeNull();
  });
});

describe("PLT-115 A-23 SegmentedControl validation parity", () => {
  const items = [
    { id: "day", label: "Day" },
    { id: "week", label: "Week" },
    { id: "month", label: "Month" },
  ];

  it("renders and announces isInvalid, errorMessage, and description", () => {
    render(
      provided(
        <SegmentedControl
          aria-label="Granularity"
          items={items}
          defaultSelectedKey="day"
          description="Choose a view interval."
          isInvalid
          errorMessage="Day view is unavailable for this range."
        />,
      ),
    );
    const group = screen.getByRole("radiogroup", { name: "Granularity" });
    expect(group.getAttribute("aria-invalid")).toBe("true");
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Day view is unavailable for this range.");
    const describedBy = group.getAttribute("aria-describedby") ?? "";
    expect(describedBy).toContain(alert.id);
    expect(screen.getByText("Choose a view interval.")).toBeTruthy();
  });

  it("runs validate on the selected key and clears when valid", () => {
    render(
      provided(
        <SegmentedControl
          aria-label="Horizon"
          items={items}
          defaultSelectedKey="month"
          validate={(key) => (key === "month" ? "Month view exceeds limit." : true)}
        />,
      ),
    );
    expect(screen.getByRole("alert").textContent).toContain("Month view exceeds limit.");
    fireEvent.click(screen.getByRole("radio", { name: "Week" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
