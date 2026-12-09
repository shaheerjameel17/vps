import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Tooltip } from "@vps/ui";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { TooltipOpenMatrix, TooltipPage } from "./Tooltip";

const meta = {
  title: "Components/Tooltip",
  component: Tooltip,
  args: {
    label: "Create task",
    shortcut: "C",
    placement: "top",
    children: <Button variant="primary">Create task</Button>,
  },
  argTypes: {
    placement: { control: "inline-radio", options: ["top", "bottom", "left", "right"] },
    isDisabled: { control: "boolean" },
    shortcut: { control: "text" },
  },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <TooltipPage />,
};

/** Hover the button, or Tab to it. */
export const Playground: Story = { parameters: { layout: "centered" } };

/** The bubble held open, on every side, with label and keycaps. */
export const OpenWithKeycaps: Story = {
  parameters: { layout: "padded" },
  render: () => <TooltipOpenMatrix />,
};

/** Tab opens the tooltip at once; Escape closes it and focus stays. */
export const OpensOnFocusClosesOnEscape: Story = {
  parameters: { layout: "centered" },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Create task" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    const tooltip = await within(document.body).findByRole("tooltip");
    await expect(tooltip).toHaveTextContent("Create task");
    await expect(button).toHaveAttribute("aria-describedby", tooltip.id);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("tooltip")).toBeNull());
    await expect(button).toHaveFocus();
  },
};
