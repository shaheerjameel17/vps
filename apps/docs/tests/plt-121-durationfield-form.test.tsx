// @vitest-environment jsdom
// Form submit, Enter-submit, validation blocking, and form.reset() tests for DurationField
// (Linear PLT-121, audit B-02; ENG-006 §19.7, §20.2).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DurationField } from "@vps/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

describe("PLT-121 DurationField submit, validation, and form.reset() (B-02)", () => {
  it("commits a valid draft on form submit without blurring first", () => {
    const onChange = vi.fn();
    let submitted: string | null = null;
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      submitted = String(new FormData(event.currentTarget).get("estimateMinutes"));
    });

    render(
      provided(
        <form data-testid="form" onSubmit={onSubmit}>
          <DurationField
            label="Estimate"
            name="estimateMinutes"
            defaultValue={30}
            onChange={onChange}
          />
          <button type="submit">Save</button>
        </form>,
      ),
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    const form = screen.getByTestId("form") as HTMLFormElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "90m" } });
    // Submit directly without firing blur first.
    fireEvent.submit(form);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(submitted).toBe("90");
    expect(onChange).toHaveBeenCalledWith(90);
    expect(input.value).toBe("1 h 30 m");
    expect(new FormData(form).get("estimateMinutes")).toBe("90");
  });

  it("commits a valid draft on form.requestSubmit() without blurring first", () => {
    let submitted: string | null = null;
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      submitted = String(new FormData(event.currentTarget).get("estimateMinutes"));
    });

    render(
      provided(
        <form data-testid="form" onSubmit={onSubmit}>
          <DurationField label="Estimate" name="estimateMinutes" defaultValue={30} />
          <button type="submit">Save</button>
        </form>,
      ),
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    const form = screen.getByTestId("form") as HTMLFormElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "1.5" } });
    act(() => {
      form.requestSubmit();
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(submitted).toBe("90");
    expect(input.value).toBe("1 h 30 m");
  });

  it("blocks submit and shows FieldShell error for invalid, out-of-range, required, and validate drafts", () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
    });

    const { rerender } = render(
      provided(
        <form data-testid="form" onSubmit={onSubmit}>
          <DurationField
            label="Estimate"
            name="estimateMinutes"
            min={30}
            max={120}
            isRequired
            validate={(minutes) =>
              minutes !== null && minutes % 15 !== 0 ? "Use 15-minute increments." : true
            }
          />
          <button type="submit">Save</button>
        </form>,
      ),
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    const form = screen.getByTestId("form") as HTMLFormElement;

    // Empty while required.
    fireEvent.submit(form);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Enter a duration.")).toBeDefined();

    // Unparseable draft.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.submit(form);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.value).toBe("abc");
    expect(screen.getByText(/1:30, 1\.5, or 90m/)).toBeDefined();

    // Below min.
    fireEvent.change(input, { target: { value: "15m" } });
    fireEvent.submit(form);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/Enter at least 30 m/)).toBeDefined();

    // Above max.
    fireEvent.change(input, { target: { value: "3h" } });
    fireEvent.submit(form);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/Enter at most 2 h/)).toBeDefined();

    // Custom validate error.
    fireEvent.change(input, { target: { value: "50m" } });
    fireEvent.submit(form);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Use 15-minute increments.")).toBeDefined();

    // Rerender without error still keeps valid submit working.
    rerender(
      provided(
        <form data-testid="form" onSubmit={onSubmit}>
          <DurationField
            label="Estimate"
            name="estimateMinutes"
            min={30}
            max={120}
            isRequired
            validate={(minutes) =>
              minutes !== null && minutes % 15 !== 0 ? "Use 15-minute increments." : true
            }
          />
          <button type="submit">Save</button>
        </form>,
      ),
    );
    fireEvent.change(input, { target: { value: "1:30" } });
    fireEvent.submit(form);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(new FormData(form).get("estimateMinutes")).toBe("90");
  });

  it("resets uncommitted draft, committed value, internal error, and hidden input on form.reset()", () => {
    const onChange = vi.fn();
    render(
      provided(
        <form data-testid="form">
          <DurationField
            label="Estimate"
            name="estimateMinutes"
            defaultValue={60}
            onChange={onChange}
          />
        </form>,
      ),
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    const form = screen.getByTestId("form") as HTMLFormElement;

    // Commit a new value, then type an invalid draft and trigger error.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "2h" } });
    fireEvent.blur(input);
    expect(input.value).toBe("2 h");
    expect(new FormData(form).get("estimateMinutes")).toBe("120");
    onChange.mockClear();

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "bad" } });
    fireEvent.blur(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/1:30, 1\.5, or 90m/)).toBeDefined();

    // form.reset() restores defaultValue, clears error/draft, resets hidden input, and skips spurious onChange.
    act(() => {
      form.reset();
    });
    expect(input.value).toBe("1 h");
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(screen.queryByText(/1:30, 1\.5, or 90m/)).toBeNull();
    expect(new FormData(form).get("estimateMinutes")).toBe("60");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("resets to empty when no defaultValue is provided", () => {
    render(
      provided(
        <form data-testid="form">
          <DurationField label="Estimate" name="estimateMinutes" />
        </form>,
      ),
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    const form = screen.getByTestId("form") as HTMLFormElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "45m" } });
    fireEvent.blur(input);
    expect(new FormData(form).get("estimateMinutes")).toBe("45");

    act(() => {
      form.reset();
    });
    expect(input.value).toBe("");
    expect(new FormData(form).get("estimateMinutes")).toBe("");
  });

  it("keeps controlled value from drifting after rejected blur, rejected submit, and reset", () => {
    const onChange = vi.fn();
    let submitted: string | null = null;
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      submitted = String(new FormData(event.currentTarget).get("budgetMinutes"));
    });

    render(
      provided(
        <form data-testid="form" onSubmit={onSubmit}>
          <DurationField
            label="Budget"
            name="budgetMinutes"
            value={60}
            onChange={onChange}
          />
        </form>,
      ),
    );

    const input = screen.getByRole("textbox", { name: "Budget" }) as HTMLInputElement;
    const form = screen.getByTestId("form") as HTMLFormElement;

    // Rejected blur.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "2h" } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(120);
    expect(input.value).toBe("1 h");
    expect(new FormData(form).get("budgetMinutes")).toBe("60");

    // Submit with valid draft sends "90" in the submit FormData, then reverts to parent's 60.
    onChange.mockClear();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "90m" } });
    fireEvent.submit(form);
    expect(onChange).toHaveBeenCalledWith(90);
    expect(submitted).toBe("90");
    expect(input.value).toBe("1 h");

    // Invalid draft cleared on form.reset() while keeping controlled value.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "nope" } });
    fireEvent.blur(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    act(() => {
      form.reset();
    });
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.value).toBe("1 h");
    expect(new FormData(form).get("budgetMinutes")).toBe("60");
  });

  it("cleans up owning-form listeners on unmount", () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
    });

    const { rerender } = render(
      provided(
        <form data-testid="form" onSubmit={onSubmit}>
          <DurationField label="Estimate" name="estimateMinutes" isRequired />
        </form>,
      ),
    );

    const form = screen.getByTestId("form") as HTMLFormElement;
    // Empty required field blocks submit while mounted.
    fireEvent.submit(form);
    expect(onSubmit).not.toHaveBeenCalled();

    // Unmount DurationField; form submits normally now.
    rerender(provided(<form data-testid="form" onSubmit={onSubmit} />));
    fireEvent.submit(form);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
