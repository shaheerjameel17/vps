// @vitest-environment jsdom
// Enter in a controlled DurationField, and the signed variant (Linear PLT-154; ENG-006 §23.2).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DurationField, parseDuration, type DurationFieldProps } from "@vps/ui";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

/** A form that reads its own state on submit, as a product dialog does. */
function ControlledForm({
  onSave,
  ...field
}: { onSave: (minutes: number | null) => void } & Partial<DurationFieldProps>) {
  const [minutes, setMinutes] = useState<number | null>(60);
  return (
    <form
      data-testid="form"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(minutes);
      }}
    >
      <DurationField label="Estimate" {...field} value={minutes} onChange={setMinutes} />
      <button type="submit">Save</button>
    </form>
  );
}

const field = (name = "Estimate") =>
  screen.getByRole("textbox", { name }) as HTMLInputElement;

function type(value: string) {
  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value } });
}

describe("PLT-154 DurationField commits before the form submits", () => {
  it("gives a controlled form the typed value, with and without a name", () => {
    for (const name of [undefined, "estimateMinutes"]) {
      const onSave = vi.fn();
      render(provided(<ControlledForm onSave={onSave} name={name} />));
      type("2:30");
      fireEvent.submit(screen.getByTestId("form"));
      expect(onSave).toHaveBeenCalledTimes(1);
      expect(onSave).toHaveBeenCalledWith(150);
      expect(field().value).toBe("2 h 30 m");
      cleanup();
    }
  });

  it("gives a controlled form null when the field was emptied", () => {
    const onSave = vi.fn();
    render(provided(<ControlledForm onSave={onSave} />));
    type("");
    fireEvent.submit(screen.getByTestId("form"));
    expect(onSave).toHaveBeenCalledWith(null);
  });

  it("does not submit a controlled form while the text is not a duration", () => {
    const onSave = vi.fn();
    render(provided(<ControlledForm onSave={onSave} />));
    type("soon");
    fireEvent.submit(screen.getByTestId("form"));
    expect(onSave).not.toHaveBeenCalled();
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("commits on Enter outside a form, once", () => {
    const onChange = vi.fn();
    render(provided(<DurationField label="Estimate" onChange={onChange} />));
    type("45m");
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(45);
    expect(field().value).toBe("45 m");
  });
});

describe("PLT-154 DurationField allowsNegative", () => {
  it("takes a reduction with either minus sign and shows it with a real one", () => {
    for (const typed of ["-2h", "−2 h", "-2:00", "- 120m"]) {
      const onSave = vi.fn();
      render(provided(<ControlledForm onSave={onSave} allowsNegative />));
      type(typed);
      fireEvent.submit(screen.getByTestId("form"));
      expect(onSave, typed).toHaveBeenCalledWith(-120);
      expect(field().value).toBe("−2 h");
      cleanup();
    }
  });

  it("still holds a negative min, and refuses a negative without the prop", () => {
    const onSave = vi.fn();
    render(provided(<ControlledForm onSave={onSave} allowsNegative min={-60} />));
    type("-2h");
    fireEvent.submit(screen.getByTestId("form"));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Enter at least −1 h.")).toBeTruthy();
    cleanup();

    render(provided(<ControlledForm onSave={onSave} />));
    type("-2h");
    fireEvent.submit(screen.getByTestId("form"));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("parses signs only when asked, and a decimal comma always", () => {
    expect(parseDuration("-1.5")).toBeNull();
    expect(parseDuration("-1.5", { allowsNegative: true })).toBe(-90);
    expect(parseDuration("+1.5", { allowsNegative: true })).toBe(90);
    expect(parseDuration("-", { allowsNegative: true })).toBeNull();
    expect(parseDuration("--1", { allowsNegative: true })).toBeNull();
    expect(Object.is(parseDuration("-0", { allowsNegative: true }), 0)).toBe(true);
    expect(parseDuration("1,5")).toBe(90);
    expect(parseDuration("1,5h")).toBe(90);
    // A comma before three digits groups thousands in many places, so it stays refused.
    expect(parseDuration("1,500")).toBeNull();
  });
});
