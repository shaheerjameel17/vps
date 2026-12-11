import type { Meta, StoryObj } from "@storybook/react-vite";
import { Checkbox, CheckboxGroup } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { CheckboxPage, CheckboxStateMatrix } from "./Checkbox";

const meta = {
  title: "Components/Checkbox",
  component: Checkbox,
  args: {
    children: "Email me",
    description: "Sent once a day.",
    errorMessage: "Choose at least one.",
    onChange: fn(),
  },
  argTypes: {
    children: { control: "text", name: "label" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    isSelected: { control: "boolean" },
    isIndeterminate: { control: "boolean" },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <CheckboxPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <CheckboxStateMatrix />,
};

/** A checkbox group of independent choices. */
export const Group: Story = {
  render: () => (
    <CheckboxGroup
      label="Notify me about"
      description="Pick any."
      defaultSelectedKeys={new Set(["mentions"])}
    >
      <Checkbox value="mentions">Mentions</Checkbox>
      <Checkbox value="assigned">Assigned to me</Checkbox>
      <Checkbox value="status">Status changes</Checkbox>
    </CheckboxGroup>
  ),
};

/** Tab reaches the checkbox and Space toggles it. */
export const KeyboardWalkthrough: Story = {
  play: async ({ canvasElement, args }) => {
    const box = within(canvasElement).getByRole("checkbox", { name: "Email me" });
    await userEvent.tab();
    await expect(box).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(box).toBeChecked();
    await userEvent.keyboard(" ");
    await expect(box).not.toBeChecked();
    await expect(args.onChange).toHaveBeenCalledTimes(2);
  },
};
