import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { DurationField } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { FieldFrame } from "./component-page";
import { DurationFieldPage, DurationFieldStateMatrix } from "./DurationField";

const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const meta = {
  title: "Components/Duration field",
  component: DurationField,
  args: {
    label: "Estimate",
    description: "Type 1:30, 1.5 (hours), or 90m.",
    placeholder: "1:30, 1.5, or 90m",
    onChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    placeholder: { control: "text" },
    min: { control: "number" },
    max: { control: "number" },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof DurationField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <DurationFieldPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <DurationFieldStateMatrix />,
};

/** Tab reaches the field, typing `1:30` and blurring commits 90 minutes and formats as `1 h 30 m`. */
export const KeyboardWalkthrough: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await userEvent.type(input, "1:30");
    await userEvent.tab();
    await expect(input).toHaveValue("1 h 30 m");
    await expect(args.onChange).toHaveBeenCalledWith(90);
  },
};

/** Invalid input shows an error on blur and keeps the typed text for correction. */
export const InvalidInput: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.tab();
    await userEvent.type(input, "abc");
    await userEvent.tab();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveValue("abc");
    await expect(input).toHaveAccessibleDescription(/1:30, 1\.5, or 90m/);
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};
