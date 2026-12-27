// Real-browser regression tests for PLT-102 (audit findings A-01, A-02):
// 1. Combobox, MultiSelect, Select and DatePicker open inside a Dialog, pick a value,
//    keep their popover open until closed, and Escape closes the popover before the Dialog.
// 2. Every input and MultiSelect chip button shows a visible keyboard focus indicator
//    (non-none outline or box-shadow) in Light and Dark themes, both densities.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import {
  Button,
  Checkbox,
  Combobox,
  DatePicker,
  DateRangePicker,
  Dialog,
  DurationField,
  MultiSelect,
  PercentSlider,
  Radio,
  RadioGroup,
  SegmentedControl,
  Select,
  Switch,
  TextField,
  VultoProvider,
  parseBusinessDate,
  type BusinessDate,
  type ComboboxItem,
  type SelectOption,
} from "@vps/ui";
import { useState } from "react";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";

const people: readonly ComboboxItem[] = [
  { id: "ananya", label: "Ananya Rao", variant: "person", email: "ananya@vulto.co" },
  { id: "tariq", label: "Tariq Mansoor", variant: "person", email: "tariq@vulto.co" },
  { id: "clara", label: "Clara Lindqvist", variant: "person" },
];

const statusOptions: readonly SelectOption[] = [
  { id: "todo", label: "To do" },
  { id: "doing", label: "In progress" },
  { id: "done", label: "Done" },
];

function day(value: string): BusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) throw new Error(`Invalid test date: ${value}`);
  return parsed;
}

const sampleDate = day("2026-12-14");

function hasVisibleFocusIndicator(element: Element | null): boolean {
  if (!element) return false;
  const style = getComputedStyle(element);
  const hasOutline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
  const hasShadow = style.boxShadow !== "none" && style.boxShadow !== "";
  return hasOutline || hasShadow;
}

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  document.documentElement.removeAttribute("data-modal-open");
});

describe("PLT-102 inputs inside Dialog (A-01)", () => {
  it("keeps Combobox open inside a Dialog, picks a value, and Escape closes popover first", async () => {
    const onSelectionChange = vi.fn();
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <VultoProvider>
          <Button onPress={() => setOpen(true)}>Assign owner</Button>
          <Dialog isOpen={open} onOpenChange={setOpen} title="Assign owner">
            <Combobox
              label="Owner"
              placeholder="Search people…"
              items={people}
              onSelectionChange={onSelectionChange}
            />
          </Dialog>
        </VultoProvider>
      );
    }

    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Assign owner" }));
    const dialog = await screen.findByRole("dialog", { name: "Assign owner" });

    const input = within(dialog).getByRole("combobox", { name: /Owner/ });
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowDown}");
    const list = await within(document.body).findByRole("listbox");
    expect(list).toBeTruthy();

    // Popover stays open on Escape closing only the popover first.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    expect(
      within(document.body).getByRole("dialog", { name: "Assign owner" }),
    ).toBeTruthy();

    // Reopen and pick a value.
    await userEvent.keyboard("{ArrowDown}");
    const option = await within(document.body).findByRole("option", {
      name: /Ananya Rao/,
    });
    await userEvent.click(option);
    await waitFor(() => expect(onSelectionChange).toHaveBeenCalledWith("ananya"));
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());

    // Escape closes Dialog (or clears Combobox first if non-empty).
    await userEvent.keyboard("{Escape}");
    if ((input as HTMLInputElement).value !== "") {
      await userEvent.keyboard("{Escape}");
    }
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Assign owner" }),
      ).toBeNull(),
    );
  });

  it("keeps MultiSelect open inside a Dialog, picks a value, and Escape closes popover first", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <VultoProvider>
          <Button onPress={() => setOpen(true)}>Edit assignees</Button>
          <Dialog isOpen={open} onOpenChange={setOpen} title="Edit assignees">
            <MultiSelect label="Assignees" placeholder="Add assignees…" items={people} />
          </Dialog>
        </VultoProvider>
      );
    }

    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Edit assignees" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit assignees" });

    const input = within(dialog).getByRole("combobox", { name: /Assignees/ });
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowDown}");
    await within(document.body).findByRole("listbox");

    const option = await within(document.body).findByRole("option", {
      name: /Ananya Rao/,
    });
    await userEvent.click(option);
    // MultiSelect keeps its popover open while adding the chip.
    expect(within(document.body).getByRole("listbox")).toBeTruthy();

    // First Escape closes popover, keeping dialog open.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    expect(
      within(dialog).getByRole("button", { name: "Remove Ananya Rao" }),
    ).toBeTruthy();
    expect(
      within(document.body).getByRole("dialog", { name: "Edit assignees" }),
    ).toBeTruthy();

    // Second Escape closes dialog.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Edit assignees" }),
      ).toBeNull(),
    );
  });

  it("keeps Select open inside a Dialog, picks a value, and Escape closes popover first", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <VultoProvider>
          <Button onPress={() => setOpen(true)}>Edit status</Button>
          <Dialog isOpen={open} onOpenChange={setOpen} title="Edit status">
            <Select label="Status" options={statusOptions} />
          </Dialog>
        </VultoProvider>
      );
    }

    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Edit status" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit status" });

    const trigger = within(dialog).getByRole("button", { name: /Status/ });
    await userEvent.click(trigger);
    await within(document.body).findByRole("listbox");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    expect(
      within(document.body).getByRole("dialog", { name: "Edit status" }),
    ).toBeTruthy();

    await userEvent.click(trigger);
    const option = await within(document.body).findByRole("option", {
      name: "In progress",
    });
    await userEvent.click(option);
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    expect(trigger.textContent).toContain("In progress");

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Edit status" }),
      ).toBeNull(),
    );
  });

  it("keeps DatePicker open inside a Dialog, picks a date, and Escape closes popover first", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <VultoProvider>
          <Button onPress={() => setOpen(true)}>Edit milestone</Button>
          <Dialog isOpen={open} onOpenChange={setOpen} title="Edit milestone">
            <DatePicker label="Target date" defaultValue={sampleDate} />
          </Dialog>
        </VultoProvider>
      );
    }

    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit milestone" });

    const trigger = within(dialog).getByRole("button", { name: /Choose date/ });
    await userEvent.click(trigger);
    await within(document.body).findByRole("grid");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("grid")).toBeNull());
    expect(
      within(document.body).getByRole("dialog", { name: "Edit milestone" }),
    ).toBeTruthy();

    await userEvent.click(trigger);
    const grid = await within(document.body).findByRole("grid");
    const dayCell = within(grid).getByRole("button", { name: /December 16, 2026/i });
    await userEvent.click(dayCell);
    await waitFor(() => expect(within(document.body).queryByRole("grid")).toBeNull());

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Edit milestone" }),
      ).toBeNull(),
    );
  });

  it("supports real typing, Tab order, and Escape closing the Dialog for a TextField inside a Dialog", async () => {
    render(
      <VultoProvider>
        <Dialog
          title="Rename project"
          trigger={<Button>Open rename</Button>}
          footer={
            <>
              <Button>Cancel</Button>
              <Button variant="primary">Save</Button>
            </>
          }
        >
          <TextField label="Project name" />
        </Dialog>
      </VultoProvider>,
    );

    const opener = screen.getByRole("button", { name: "Open rename" });
    await userEvent.click(opener);
    const dialog = await screen.findByRole("dialog", { name: "Rename project" });

    const input = within(dialog).getByRole("textbox", { name: "Project name" });
    await userEvent.click(input);
    await userEvent.type(input, "Platform Audit");
    expect(input).toHaveValue("Platform Audit");

    await userEvent.tab();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.tab();
    expect(within(dialog).getByRole("button", { name: "Save" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Rename project" })).toBeNull();
    });
    await waitFor(() => expect(opener).toHaveFocus());
  });
});

// The plays in Components/Dialog cover the keyboard. A screen reader's press is a click without
// a pointer, after which React Aria moves the focus a frame later.
describe("PLT-177 focus after a press by a screen reader", () => {
  it.each([
    ["the first field", false, "Name"],
    ["the field with autoFocus", true, "Code"],
  ])("goes to %s", async (_, autoFocus, name) => {
    render(
      <Dialog title="New project" trigger={<Button>New project</Button>}>
        <TextField label="Name" />
        <TextField label="Code" autoFocus={autoFocus} />
      </Dialog>,
    );
    screen.getByRole("button", { name: "New project" }).click();
    const dialog = await screen.findByRole("dialog", { name: "New project" });
    const field = within(dialog).getByRole("textbox", { name });
    await waitFor(() => expect(document.activeElement).toBe(field));
  });
});

describe.each([
  { theme: "light" as const, density: "comfortable" as const },
  { theme: "dark" as const, density: "compact" as const },
])("PLT-102 keyboard focus indicators ($theme $density, A-02)", ({ theme, density }) => {
  it("shows a non-none outline or box-shadow on keyboard focus for every input and MultiSelect chip button", async () => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = density;
    render(
      <VultoProvider>
        <div style={{ display: "grid", gap: "12px", maxWidth: "420px" }}>
          <TextField label="Title" />
          <Select label="Status" options={statusOptions} />
          <Combobox label="Owner" items={people} />
          <MultiSelect
            label="Assignees"
            items={people}
            defaultSelectedKeys={new Set(["ananya", "tariq", "clara"])}
            maxVisibleChips={1}
          />
          <DurationField label="Estimate" defaultValue={90} />
          <DatePicker label="Due date" defaultValue={sampleDate} />
          <DateRangePicker
            label="Window"
            defaultValue={{ start: sampleDate, end: day("2026-12-18") }}
          />
          <Checkbox>Billable</Checkbox>
          <RadioGroup label="Billing" defaultSelectedKey="tm">
            <Radio value="tm">Time & materials</Radio>
            <Radio value="fixed">Fixed fee</Radio>
          </RadioGroup>
          <Switch>Active</Switch>
          <SegmentedControl
            aria-label="View"
            items={[
              { id: "list", label: "List" },
              { id: "board", label: "Board" },
            ]}
            defaultSelectedKey="list"
          />
          <PercentSlider label="Allocation" defaultValue={50} />
        </div>
      </VultoProvider>,
    );

    // 1. TextField
    await userEvent.tab();
    const textInput = screen.getByRole("textbox", { name: "Title" });
    expect(document.activeElement).toBe(textInput);
    expect(hasVisibleFocusIndicator(textInput)).toBe(true);

    // 2. Select
    await userEvent.tab();
    const selectTrigger = screen.getByRole("button", { name: /Status/ });
    expect(document.activeElement).toBe(selectTrigger);
    expect(hasVisibleFocusIndicator(selectTrigger)).toBe(true);

    // 3. Combobox (field box has data-focus-within)
    await userEvent.tab();
    const comboboxInput = screen.getByRole("combobox", { name: "Owner" });
    expect(document.activeElement).toBe(comboboxInput);
    expect(hasVisibleFocusIndicator(comboboxInput.closest(".vps-combobox__box"))).toBe(
      true,
    );

    // 4. MultiSelect: roving chip group (one Tab stop) -> "+N" overflow button -> input (field box)
    await userEvent.tab();
    const chip = document.querySelector<HTMLElement>('[data-chip-id="ananya"]');
    expect(document.activeElement).toBe(chip);
    expect(hasVisibleFocusIndicator(chip)).toBe(true);

    await userEvent.tab();
    const overflowBtn = screen.getByRole("button", { name: "Show 2 more selected" });
    expect(document.activeElement).toBe(overflowBtn);
    expect(hasVisibleFocusIndicator(overflowBtn)).toBe(true);

    await userEvent.tab();
    const multiInput = screen.getByRole("combobox", { name: "Assignees" });
    expect(document.activeElement).toBe(multiInput);
    expect(hasVisibleFocusIndicator(multiInput.closest(".vps-multi-select__box"))).toBe(
      true,
    );

    // Tab past MultiSelect's clear button to DurationField
    await userEvent.tab();
    await userEvent.tab();
    const durationInput = screen.getByRole("textbox", { name: "Estimate" });
    expect(document.activeElement).toBe(durationInput);
    expect(hasVisibleFocusIndicator(durationInput)).toBe(true);

    // 6. DatePicker (first date segment focuses, box gets data-focus-within)
    await userEvent.tab();
    const dateBox = document.querySelector(
      '[data-kind="date-picker"] .vps-date-picker__box',
    );
    expect(hasVisibleFocusIndicator(dateBox)).toBe(true);

    // Tab past remaining DatePicker segments (month, year) + calendar trigger (3 tabs)
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();

    // 7. DateRangePicker (start day segment focuses, box gets data-focus-within)
    await userEvent.tab();
    const rangeBox = document.querySelector(
      '[data-kind="date-range-picker"] .vps-date-picker__box',
    );
    expect(hasVisibleFocusIndicator(rangeBox)).toBe(true);

    // Tab past remaining 5 segments + trigger (6 tabs)
    for (let i = 0; i < 6; i++) await userEvent.tab();

    // 8. Checkbox
    await userEvent.tab();
    const checkbox = screen.getByRole("checkbox", { name: "Billable" });
    expect(document.activeElement).toBe(checkbox);
    expect(
      hasVisibleFocusIndicator(
        checkbox.closest(".vps-checkbox__button")?.querySelector(".vps-checkbox__box") ??
          null,
      ),
    ).toBe(true);

    // 9. Radio
    await userEvent.tab();
    const radio = screen.getByRole("radio", { name: "Time & materials" });
    expect(document.activeElement).toBe(radio);
    expect(
      hasVisibleFocusIndicator(
        radio.closest(".vps-radio__button")?.querySelector(".vps-radio__mark") ?? null,
      ),
    ).toBe(true);

    // 10. Switch
    await userEvent.tab();
    const switchInput = screen.getByRole("switch", { name: "Active" });
    expect(document.activeElement).toBe(switchInput);
    expect(
      hasVisibleFocusIndicator(
        switchInput.closest(".vps-switch__button")?.querySelector(".vps-switch__track") ??
          null,
      ),
    ).toBe(true);

    // 11. SegmentedControl
    await userEvent.tab();
    const segment = screen.getByRole("radio", { name: "List" });
    expect(document.activeElement).toBe(segment);
    expect(hasVisibleFocusIndicator(segment)).toBe(true);

    // 12. PercentSlider
    await userEvent.tab();
    const slider = screen.getByRole("slider", { name: "Allocation" });
    expect(document.activeElement).toBe(slider);
    expect(hasVisibleFocusIndicator(slider.closest(".vps-percent-slider__thumb"))).toBe(
      true,
    );
  });
});
