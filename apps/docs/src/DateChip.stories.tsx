import type { Meta, StoryObj } from "@storybook/react-vite";
import { DateChip } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import {
  DateChipPage,
  DateChipStateMatrix,
  docsToday,
  dueDates,
  NoDateChip,
} from "./DateChip";

const meta = {
  title: "Components/Date chip",
  component: DateChip,
  args: { date: dueDates.overdue, today: docsToday },
  argTypes: {
    date: { control: "text" },
    today: { control: "text" },
    locale: { control: "text" },
    isDisabled: { control: "boolean" },
    onPress: { control: false },
  },
} satisfies Meta<typeof DateChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <DateChipPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <DateChipStateMatrix />,
};

/** Without onPress the chip is text: it takes no focus, and its name says overdue. */
export const Static: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(canvas.getByText("5 Dec")).toBeVisible();
    await expect(canvasElement).toHaveTextContent("Due 5 Dec, overdue");
  },
};

/** A value that is not a day: "No date", muted and with no tone, and no error. */
export const NoDate: Story = {
  render: () => <NoDateChip />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No date")).toBeVisible();
    const chip = canvasElement.querySelector(".vps-date-chip");
    await expect(chip).toHaveAttribute("data-invalid");
    await expect(chip).not.toHaveAttribute("data-tone");
    await expect(canvasElement.querySelector("time")).toBeNull();
  },
};

/** With onPress the chip is a button: Tab reaches it, and Space and Enter press it. */
export const Interactive: Story = {
  args: { onPress: fn() },
  play: async ({ canvasElement, args }) => {
    const chip = within(canvasElement).getByRole("button", {
      name: "Due 5 Dec, overdue",
    });
    await userEvent.tab();
    await expect(chip).toHaveFocus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    await expect(args.onPress).toHaveBeenCalledTimes(2);
  },
};
