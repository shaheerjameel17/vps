import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Button, DateRangePicker, Dialog, space, type DateRange } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  DateRangePickerPage,
  DateRangePickerStateMatrix,
  samplePresets,
  sampleRange,
} from "./DateRangePicker";
import { isWeekendDay, sampleHolidays, sampleMaxDate, sampleMinDate } from "./DatePicker";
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
  title: "Components/DateRangePicker",
  component: DateRangePicker,
  args: {
    label: "Allocation window",
    description: "Start through end date.",
    errorMessage: "Choose a valid date range.",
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
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <DateRangePickerPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
  args: { defaultValue: sampleRange, presets: samplePresets },
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <DateRangePickerStateMatrix />,
};

export const WithPresetsAndHolidays: Story = {
  parameters: { layout: "padded" },
  decorators: [openDecorator],
  args: {
    defaultOpen: true,
    defaultValue: sampleRange,
    presets: samplePresets,
    holidays: sampleHolidays,
    isNonWorkingDay: isWeekendDay,
  },
};

export const MinMaxAndUnavailable: Story = {
  parameters: { layout: "padded" },
  decorators: [openDecorator],
  args: {
    defaultOpen: true,
    defaultValue: sampleRange,
    minValue: sampleMinDate,
    maxValue: sampleMaxDate,
    isDateUnavailable: isWeekendDay,
  },
};

export const Densities: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space["16"] }}>
      <FieldFrame>
        <DateRangePicker label="Medium (default)" size="md" defaultValue={sampleRange} />
      </FieldFrame>
      <FieldFrame>
        <DateRangePicker label="Small" size="sm" defaultValue={sampleRange} />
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
        <Button onPress={() => setOpen(true)}>Plan phase</Button>
        <Dialog isOpen={open} onOpenChange={setOpen} title="Plan phase">
          <DateRangePicker
            label="Phase dates"
            defaultValue={sampleRange}
            presets={samplePresets}
          />
        </Dialog>
      </>
    );
  },
};

/** Opens range popover with min/max bounds, verifies out-of-range preset is disabled, and selects an in-range preset. */
export const PresetsWithMinMax: Story = {
  parameters: { layout: "padded" },
  decorators: [openDecorator],
  args: {
    defaultOpen: true,
    placeholder: "2026-12-14",
    minValue: sampleMinDate,
    maxValue: sampleMaxDate,
    presets: samplePresets,
  },
  play: async ({ args }) => {
    const grid = await within(document.body).findByRole("grid");
    await expect(grid).toBeInTheDocument();

    // "Next week" (21–27 Dec) extends past maxValue (23 Dec), so it is disabled.
    const nextWeek = within(document.body).getByRole("button", { name: "Next week" });
    await expect(nextWeek).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(nextWeek);
    await expect(args.onChange).not.toHaveBeenCalled();

    // "This week" (14–20 Dec) is within [7 Dec, 23 Dec] and remains selectable.
    const thisWeek = within(document.body).getByRole("button", { name: "This week" });
    await expect(thisWeek).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(thisWeek);
    await waitFor(() =>
      expect(args.onChange).toHaveBeenCalledWith({
        start: "2026-12-14",
        end: "2026-12-20",
      }),
    );
  },
};

/** Opens range popover, selects a preset, and verifies Escape closes and returns focus. */
export const KeyboardAndPresetSelection: Story = {
  decorators: [framed],
  args: {
    defaultValue: sampleRange,
    presets: samplePresets,
  },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const trigger = view.getByRole("button", { name: /Choose date range/ });
    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const grid = await within(document.body).findByRole("grid");
    await expect(grid).toBeInTheDocument();

    const presetBtn = within(document.body).getByRole("button", { name: "Next week" });
    await userEvent.click(presetBtn);
    await waitFor(() =>
      expect(args.onChange).toHaveBeenCalledWith({
        start: "2026-12-21",
        end: "2026-12-27",
      }),
    );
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

export const KeyboardRangeSelection: Story = {
  name: "Keyboard range selection (ENG-006 §6, A-28)",
  decorators: [framed],
  args: {
    defaultValue: sampleRange,
  },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const trigger = view.getByRole("button", { name: /Choose date range/ });
    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const grid = await within(document.body).findByRole("grid");
    await waitFor(() => expect(grid.contains(document.activeElement)).toBe(true));

    // Select start date with Enter, move two days forward with ArrowRight, select end date with Enter.
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{Enter}");

    await waitFor(() => expect(within(document.body).queryByRole("grid")).toBeNull());
    await waitFor(() => {
      expect(args.onChange).toHaveBeenCalledTimes(1);
    });
    const calls = (args.onChange as ReturnType<typeof fn>).mock.calls;
    const selected = calls[0]?.[0] as { start: string; end: string } | undefined;
    await expect(selected?.start).toBeDefined();
    await expect(selected?.end).toBeDefined();
    await expect(selected?.start !== selected?.end).toBe(true);
  },
};

/** The day, month and year of one of the two dates, by what they say. */
function segments(root: HTMLElement, date: "Start" | "End") {
  const view = within(root);
  const part = (name: string) =>
    view.getByRole("spinbutton", { name: new RegExp(`^${name}, ${date} Date`) });
  return { day: part("day"), month: part("month"), year: part("year") };
}

async function typeDate(root: HTMLElement, date: "Start" | "End", keys: string) {
  const { day } = segments(root, date);
  await userEvent.click(day);
  await userEvent.keyboard(keys);
}

const read = (root: HTMLElement, date: "Start" | "End") => {
  const { day, month, year } = segments(root, date);
  return [day, month, year].map((part) => Number(part.textContent)).join("-");
};

function ControlledRange(args: React.ComponentProps<typeof DateRangePicker>) {
  const [range, setRange] = useState<DateRange | null>(args.value ?? null);
  return (
    <DateRangePicker
      {...args}
      value={range}
      onChange={(next) => {
        setRange(next);
        args.onChange?.(next);
      }}
    />
  );
}

const lastRange = (onChange: unknown) =>
  (onChange as ReturnType<typeof fn>).mock.calls.at(-1)?.[0] as DateRange | null;

/** Typed digit by digit, start first: the dates stay in their own fields and end as typed. */
export const TypedStartFirst: Story = {
  decorators: [framed],
  args: { defaultValue: sampleRange },
  play: async ({ canvasElement, args }) => {
    await typeDate(canvasElement, "Start", "04012027");
    await typeDate(canvasElement, "End", "22012027");
    await expect(read(canvasElement, "Start")).toBe("4-1-2027");
    await expect(read(canvasElement, "End")).toBe("22-1-2027");
    await expect(lastRange(args.onChange)).toEqual({
      start: "2027-01-04",
      end: "2027-01-22",
    });
    // Nothing half typed was reported: no year of one, two or three digits, and no swap.
    for (const [range] of (args.onChange as ReturnType<typeof fn>).mock.calls) {
      await expect(range.start >= "2026-01-01" && range.start <= range.end).toBe(true);
    }
  },
};

/** The end first, into an empty field that the app controls. */
export const TypedEndFirst: Story = {
  decorators: [framed],
  render: (args) => <ControlledRange {...args} />,
  play: async ({ canvasElement, args }) => {
    await typeDate(canvasElement, "End", "22012027");
    await expect(args.onChange).not.toHaveBeenCalled();
    await typeDate(canvasElement, "Start", "04012027");
    await expect(read(canvasElement, "Start")).toBe("4-1-2027");
    await expect(read(canvasElement, "End")).toBe("22-1-2027");
    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(lastRange(args.onChange)).toEqual({
      start: "2027-01-04",
      end: "2027-01-22",
    });
  },
};

/** An end before the start is an error on leaving the field. It is not swapped, and not reported. */
export const EndBeforeStart: Story = {
  decorators: [framed],
  args: { value: sampleRange, errorMessage: undefined },
  render: (args) => <ControlledRange {...args} />,
  play: async ({ canvasElement, args }) => {
    await typeDate(canvasElement, "End", "01122026");
    await userEvent.tab();
    await userEvent.tab();
    await expect(
      await within(canvasElement).findByText("Start date must be before end date."),
    ).toBeInTheDocument();
    await expect(read(canvasElement, "Start")).toBe("14-12-2026");
    await expect(read(canvasElement, "End")).toBe("1-12-2026");
    await expect(args.onChange).not.toHaveBeenCalled();

    // Putting it right reports the range and takes the error away.
    await typeDate(canvasElement, "End", "20122026");
    await userEvent.tab();
    await expect(lastRange(args.onChange)).toEqual({
      start: "2026-12-14",
      end: "2026-12-20",
    });
    await waitFor(() =>
      expect(
        within(canvasElement).queryByText("Start date must be before end date."),
      ).toBeNull(),
    );
  },
};
