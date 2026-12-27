import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Button, DatePicker, Dialog, space } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  DatePickerPage,
  DatePickerStateMatrix,
  isWeekendDay,
  sampleDate,
  sampleHolidays,
  sampleMaxDate,
  sampleMinDate,
} from "./DatePicker";
import { FieldFrame } from "./component-page";

const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const openDecorator: Decorator = (Story) => (
  <div style={{ minBlockSize: "var(--size-overlay-dialog-sm)" }}>
    <FieldFrame>
      <Story />
    </FieldFrame>
  </div>
);

const meta = {
  title: "Components/DatePicker",
  component: DatePicker,
  args: {
    label: "Due date",
    description: "Week starts on Monday.",
    errorMessage: "Enter a valid date.",
    onChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    size: { control: "radio", options: ["sm", "md"] },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <DatePickerPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
  args: { defaultValue: sampleDate },
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <DatePickerStateMatrix />,
};

export const WithHolidaysAndUnavailable: Story = {
  parameters: { layout: "padded" },
  decorators: [openDecorator],
  args: {
    defaultOpen: true,
    defaultValue: sampleDate,
    holidays: sampleHolidays,
    isNonWorkingDay: isWeekendDay,
    isDateUnavailable: isWeekendDay,
  },
  play: async () => {
    const grid = await within(document.body).findByRole("grid");
    const christmas = within(grid).getByRole("button", {
      name: /25 December 2026, Christmas Day, holiday/i,
    });
    await expect(christmas).toHaveAttribute(
      "aria-label",
      "Friday, 25 December 2026, Christmas Day, holiday",
    );

    const weekendUnavailable = within(grid).getByRole("button", {
      name: /19 December 2026, non-working day, unavailable/i,
    });
    await expect(weekendUnavailable).toHaveAttribute("aria-disabled", "true");
  },
};

export const MinAndMax: Story = {
  parameters: { layout: "padded" },
  decorators: [openDecorator],
  args: {
    defaultOpen: true,
    defaultValue: sampleDate,
    minValue: sampleMinDate,
    maxValue: sampleMaxDate,
  },
};

export const Densities: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space["16"] }}>
      <FieldFrame>
        <DatePicker label="Medium (default)" size="md" defaultValue={sampleDate} />
      </FieldFrame>
      <FieldFrame>
        <DatePicker label="Small" size="sm" defaultValue={sampleDate} />
      </FieldFrame>
    </div>
  ),
};

export const InsideDialog: Story = {
  parameters: { layout: "padded" },
  render: function DialogStory() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onPress={() => setOpen(true)}>Edit milestone</Button>
        <Dialog isOpen={open} onOpenChange={setOpen} title="Edit milestone">
          <DatePicker
            label="Target date"
            defaultValue={sampleDate}
            holidays={sampleHolidays}
          />
        </Dialog>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await userEvent.click(view.getByRole("button", { name: "Edit milestone" }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Edit milestone",
    });
    const trigger = within(dialog).getByRole("button", { name: /Choose date/ });
    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const grid = await within(document.body).findByRole("grid");
    await expect(grid).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("grid")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());

    // Reopen and pick a day.
    await userEvent.keyboard("{Enter}");
    await within(document.body).findByRole("grid");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await waitFor(() => expect(within(document.body).queryByRole("grid")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Edit milestone" }),
      ).toBeNull(),
    );
  },
};

/** Opens calendar from trigger, navigates by keyboard, selects a day, and verifies Escape focus return. */
export const KeyboardAndSelection: Story = {
  decorators: [framed],
  args: {
    defaultValue: sampleDate,
    holidays: sampleHolidays,
  },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const trigger = view.getByRole("button", { name: /Choose date/ });
    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const grid = await within(document.body).findByRole("grid");
    await expect(grid).toBeInTheDocument();

    // Monday-first header check.
    const firstHeader = grid.querySelector("thead th");
    await expect(firstHeader?.textContent).toMatch(/^M/i);

    await userEvent.keyboard("{ArrowRight}{Enter}");
    await waitFor(() => expect(args.onChange).toHaveBeenCalledWith("2026-12-15"));
    await waitFor(() => expect(within(document.body).queryByRole("grid")).toBeNull());

    // Re-open and Escape returns focus to trigger.
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await within(document.body).findByRole("grid");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("grid")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

const segment = (root: HTMLElement, name: string) =>
  within(root).getByRole("spinbutton", { name: new RegExp(`^${name}`) });

/** Typed digit by digit into an empty field: one change, when the date is whole. */
export const TypedDate: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    await userEvent.click(segment(canvasElement, "day"));
    await userEvent.keyboard("04012027");
    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(args.onChange).toHaveBeenCalledWith("2027-01-04");
  },
};

/** A half-typed year is an error on leaving the field, and is not reported. */
export const HalfTypedYear: Story = {
  decorators: [framed],
  args: { defaultValue: sampleDate, errorMessage: undefined },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(segment(canvasElement, "year"));
    await userEvent.keyboard("202");
    await userEvent.tab();
    await userEvent.tab();
    await expect(
      await within(canvasElement).findByText("Enter a year with four digits."),
    ).toBeInTheDocument();
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};

/** A field that is left with a part missing reports `null`, once. */
export const LeftIncomplete: Story = {
  decorators: [framed],
  args: { defaultValue: sampleDate },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(segment(canvasElement, "year"));
    await userEvent.keyboard("{Backspace>4/}");
    await expect(args.onChange).not.toHaveBeenCalled();
    await userEvent.tab();
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(args.onChange).toHaveBeenCalledWith(null);
  },
};
