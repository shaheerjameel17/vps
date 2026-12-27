// Real-browser Chromium tests for PLT-121 DurationField form integration (audit B-02).
// Verifies real FormData on Enter-submit (valid + invalid), submit-without-blur,
// form.requestSubmit(), form.reset() after draft and error, and controlled value stability.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Button, DurationField, VultoProvider } from "@vps/ui";
import { useState } from "react";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe("PLT-121 DurationField form submit and reset in Chromium (B-02)", () => {
  it("commits a valid draft on Enter-submit and reads canonical minutes from FormData", async () => {
    const submitted: string[] = [];
    const onChange = vi.fn();

    render(
      <VultoProvider>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitted.push(
              String(new FormData(event.currentTarget).get("estimateMinutes")),
            );
          }}
        >
          <DurationField
            label="Estimate"
            name="estimateMinutes"
            defaultValue={30}
            onChange={onChange}
          />
          <Button type="submit">Save</Button>
        </form>
      </VultoProvider>,
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "90m{Enter}");

    await waitFor(() => expect(submitted).toEqual(["90"]));
    expect(onChange).toHaveBeenCalledWith(90);
    expect(input.value).toBe("1 h 30 m");
  });

  it("gives a form that keeps its own state the typed value, on Enter and on requestSubmit (PLT-154)", async () => {
    const saved: (number | null)[] = [];
    function EstimateForm() {
      const [minutes, setMinutes] = useState<number | null>(30);
      return (
        <form
          data-testid="controlled"
          onSubmit={(event) => {
            event.preventDefault();
            saved.push(minutes);
          }}
        >
          <DurationField label="Estimate" value={minutes} onChange={setMinutes} />
          <Button type="submit">Save</Button>
        </form>
      );
    }
    render(
      <VultoProvider>
        <EstimateForm />
      </VultoProvider>,
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "2:30{Enter}");
    await waitFor(() => expect(saved).toEqual([150]));
    expect(input.value).toBe("2 h 30 m");

    await userEvent.clear(input);
    await userEvent.type(input, "45m");
    (screen.getByTestId("controlled") as HTMLFormElement).requestSubmit();
    await waitFor(() => expect(saved).toEqual([150, 45]));
  });

  it("blocks Enter-submit on an invalid draft and shows the FieldShell validation error", async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
    });

    render(
      <VultoProvider>
        <form onSubmit={onSubmit}>
          <DurationField label="Estimate" name="estimateMinutes" defaultValue={30} />
          <Button type="submit">Save</Button>
        </form>
      </VultoProvider>,
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "abc{Enter}");

    await waitFor(() => expect(input.getAttribute("aria-invalid")).toBe("true"));
    expect(screen.getByText(/1:30, 1\.5, or 90m/)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("commits on submit-without-blur and on form.requestSubmit() reading real FormData", async () => {
    const submitted: string[] = [];

    render(
      <VultoProvider>
        <form
          data-testid="duration-form"
          onSubmit={(event) => {
            event.preventDefault();
            submitted.push(
              String(new FormData(event.currentTarget).get("estimateMinutes")),
            );
          }}
        >
          <DurationField label="Estimate" name="estimateMinutes" defaultValue={30} />
          <button type="submit" onMouseDown={(event) => event.preventDefault()}>
            Save without blur
          </button>
        </form>
      </VultoProvider>,
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    const form = screen.getByTestId("duration-form") as HTMLFormElement;

    // Submit button click without blurring first (mousedown prevents blur).
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "2:15");
    await userEvent.click(screen.getByRole("button", { name: "Save without blur" }));
    await waitFor(() => expect(submitted).toEqual(["135"]));

    // Programmatic form.requestSubmit() while input still has focus.
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "1.5");
    form.requestSubmit();
    await waitFor(() => expect(submitted).toEqual(["135", "90"]));
  });

  it("restores defaultValue, clears draft and error, and resets FormData on form.reset()", async () => {
    const onChange = vi.fn();

    render(
      <VultoProvider>
        <form data-testid="reset-form">
          <DurationField
            label="Estimate"
            name="estimateMinutes"
            defaultValue={60}
            onChange={onChange}
          />
          <button type="reset">Reset</button>
        </form>
      </VultoProvider>,
    );

    const input = screen.getByRole("textbox", { name: "Estimate" }) as HTMLInputElement;
    const form = screen.getByTestId("reset-form") as HTMLFormElement;

    // Uncommitted draft followed by reset.
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "2h");
    form.reset();
    await waitFor(() => expect(input.value).toBe("1 h"));
    expect(new FormData(form).get("estimateMinutes")).toBe("60");

    // Validation error followed by reset.
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "nope");
    await userEvent.tab();
    await waitFor(() => expect(input.getAttribute("aria-invalid")).toBe("true"));
    expect(screen.getByText(/1:30, 1\.5, or 90m/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(input.getAttribute("aria-invalid")).toBeNull());
    expect(input.value).toBe("1 h");
    expect(screen.queryByText(/1:30, 1\.5, or 90m/)).toBeNull();
    expect(new FormData(form).get("estimateMinutes")).toBe("60");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps controlled value from drifting after a rejected blur", async () => {
    const onChange = vi.fn();

    render(
      <VultoProvider>
        <form data-testid="controlled-form">
          <DurationField
            label="Budget"
            name="budgetMinutes"
            value={60}
            onChange={onChange}
          />
        </form>
      </VultoProvider>,
    );

    const input = screen.getByRole("textbox", { name: "Budget" }) as HTMLInputElement;
    const form = screen.getByTestId("controlled-form") as HTMLFormElement;

    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "2h");
    await userEvent.tab();

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(120));
    expect(input.value).toBe("1 h");
    expect(new FormData(form).get("budgetMinutes")).toBe("60");
  });
});
