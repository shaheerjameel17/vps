import type { Meta, StoryObj } from "@storybook/react-vite";
import { Switch } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { SwitchPage, SwitchStateMatrix } from "./Switch";

const meta = {
  title: "Components/Switch",
  component: Switch,
  args: {
    children: "Weekly digest",
    description: "Applies at once.",
    errorMessage: "This could not be saved.",
    onChange: fn(),
  },
  argTypes: {
    children: { control: "text", name: "label" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    isSelected: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SwitchPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <SwitchStateMatrix />,
};

/** Tab reaches the switch and Space turns it on and off. */
export const KeyboardWalkthrough: Story = {
  play: async ({ canvasElement, args }) => {
    const toggle = within(canvasElement).getByRole("switch", { name: "Weekly digest" });
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(toggle).toBeChecked();
    await userEvent.keyboard(" ");
    await expect(toggle).not.toBeChecked();
    await expect(args.onChange).toHaveBeenCalledTimes(2);
  },
};
