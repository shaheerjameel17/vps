import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { TextArea } from "@vps/ui";
import { expect, userEvent, within } from "storybook/test";
import { FieldFrame } from "./component-page";
import { TextAreaPage, TextAreaStateMatrix } from "./TextArea";

/** A field fills the width it is given, as in a form. */
const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const meta = {
  title: "Components/Text area",
  component: TextArea,
  args: {
    label: "Description",
    description: "Plain text. Up to 500 characters.",
    errorMessage: "Write a description.",
    placeholder: "What needs to happen?",
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    placeholder: { control: "text" },
    rows: { control: { type: "number", min: 2, max: 12 } },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof TextArea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <TextAreaPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <TextAreaStateMatrix />,
};

/** Enter starts a new line; Tab leaves the area. */
export const KeyboardWalkthrough: Story = {
  decorators: [framed],
  play: async ({ canvasElement }) => {
    const area = within(canvasElement).getByRole("textbox", { name: "Description" });
    await userEvent.tab();
    await expect(area).toHaveFocus();
    await userEvent.keyboard("One{Enter}Two");
    await expect(area).toHaveValue("One\nTwo");
    await userEvent.tab();
    await expect(area).not.toHaveFocus();
  },
};
