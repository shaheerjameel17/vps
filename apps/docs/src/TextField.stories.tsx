import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Search, TextField } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { FieldFrame } from "./component-page";
import { TextFieldPage, TextFieldStateMatrix } from "./TextField";

const icons = { none: undefined, Search };

/** A field fills the width it is given, as in a form. */
const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const meta = {
  title: "Components/Text field",
  component: TextField,
  args: {
    label: "Task title",
    description: "Shown in lists and in the inbox.",
    errorMessage: "Enter a title.",
    placeholder: "Write a title",
    onChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    placeholder: { control: "text" },
    type: {
      control: "select",
      options: ["text", "email", "url", "tel", "password", "search"],
    },
    icon: { control: "select", options: Object.keys(icons), mapping: icons },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The usage page: purpose, anatomy, variants, states, keyboard, accessibility, tokens. */
export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <TextFieldPage />,
};

/** Live controls for every property. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

/** Every state, empty and filled. */
export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <TextFieldStateMatrix />,
};

/** Tab reaches the field, typing edits it, and the label names it. */
export const KeyboardWalkthrough: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("textbox", { name: "Task title" });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await userEvent.keyboard("Plan");
    await expect(input).toHaveValue("Plan");
    await expect(args.onChange).toHaveBeenCalled();
  },
};

/** An invalid field announces its error as the description. */
export const InvalidIsDescribed: Story = {
  decorators: [framed],
  args: { isInvalid: true },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox", { name: "Task title" });
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription(/Enter a title/);
  },
};
