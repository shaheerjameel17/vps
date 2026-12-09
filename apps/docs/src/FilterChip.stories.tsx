import type { Meta, StoryObj } from "@storybook/react-vite";
import { FilterChip, ListFilter } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { FilterChipPage, FilterChipStateMatrix } from "./FilterChip";

const meta = {
  title: "Components/Filter chip",
  component: FilterChip,
  args: {
    children: "Assignee",
    icon: ListFilter,
    count: 2,
    onChange: fn(),
  },
  argTypes: {
    children: { control: "text", name: "label" },
    count: { control: "number" },
    icon: { control: false },
    isSelected: { control: "boolean" },
    isDisabled: { control: "boolean" },
  },
} satisfies Meta<typeof FilterChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <FilterChipPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <FilterChipStateMatrix />,
};

/** Tab reaches the chip; Space and Enter turn the filter on and off. */
export const KeyboardWalkthrough: Story = {
  play: async ({ canvasElement, args }) => {
    const chip = within(canvasElement).getByRole("button", { name: /Assignee/ });
    await userEvent.tab();
    await expect(chip).toHaveFocus();
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.keyboard(" ");
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{Enter}");
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await expect(args.onChange).toHaveBeenCalledTimes(2);
  },
};
