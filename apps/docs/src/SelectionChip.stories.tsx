import type { Meta, StoryObj } from "@storybook/react-vite";
import { SelectionChipGroup } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { SelectionChipPage, SelectionChipStateMatrix, teams } from "./SelectionChip";

const meta = {
  title: "Components/Selection chip",
  component: SelectionChipGroup,
  args: {
    label: "Teams",
    items: teams,
    selectionMode: "multiple",
    defaultSelectedKeys: new Set(["design"]),
    onSelectionChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    selectionMode: { control: "inline-radio", options: ["single", "multiple"] },
    items: { control: false },
    isDisabled: { control: "boolean" },
  },
} satisfies Meta<typeof SelectionChipGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SelectionChipPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <SelectionChipStateMatrix />,
};

/** Arrow keys move between chips and skip the disabled one; Space chooses. */
export const KeyboardWalkthrough: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const design = canvas.getByRole("row", { name: "Design" });
    const delivery = canvas.getByRole("row", { name: "Delivery" });
    await userEvent.tab();
    await expect(design).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(delivery).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(delivery).toHaveAttribute("aria-selected", "true");
    await expect(args.onSelectionChange).toHaveBeenCalledTimes(1);
  },
};

function RemovableChips() {
  const [items, setItems] = useState(teams.slice(0, 3));
  return (
    <SelectionChipGroup
      label="Added teams"
      items={items}
      onRemove={(ids) => setItems((current) => current.filter(({ id }) => !ids.has(id)))}
    />
  );
}

/** Backspace and Delete remove the focused chip, and so does its button. */
export const RemoveWithKeyboard: Story = {
  render: () => <RemovableChips />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    // The chip is named by its label; the remove button inside it has its own name.
    await expect(canvas.getByRole("row", { name: "Design" })).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Remove Design" })).toBeVisible();
    await userEvent.keyboard("{Backspace}");
    await expect(canvas.queryByRole("row", { name: /Design/ })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: /Remove Finance/ }));
    await expect(canvas.queryByRole("row", { name: /Finance/ })).toBeNull();
    await expect(canvas.getByRole("row", { name: /Delivery/ })).toBeVisible();
  },
};
