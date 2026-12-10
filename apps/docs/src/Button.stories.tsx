import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, ChevronRight, Plus, Trash2 } from "@vps/ui";
import { buttonSizes, buttonVariants } from "@vps/ui/internal";
import { expect, fn, userEvent, within } from "storybook/test";
import { ButtonPage, ButtonStateMatrix } from "./Button";

const icons = { none: undefined, Plus, ChevronRight, Trash2 };

const meta = {
  title: "Components/Button",
  component: Button,
  args: { children: "Create task", onPress: fn() },
  argTypes: {
    variant: { control: "select", options: buttonVariants },
    size: { control: "inline-radio", options: buttonSizes },
    iconStart: { control: "select", options: Object.keys(icons), mapping: icons },
    iconEnd: { control: "select", options: Object.keys(icons), mapping: icons },
    isDisabled: { control: "boolean" },
    isPending: { control: "boolean" },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The usage page: purpose, anatomy, variants, states, keyboard, accessibility, tokens. */
export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ButtonPage />,
};

/** Live controls for every property. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  args: { variant: "primary", size: "md" },
};

/** Every variant in every state React Aria exposes. */
export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <ButtonStateMatrix />,
};

/** Tab reaches the button; Space and Enter press it. Runs in the Interactions panel. */
export const KeyboardWalkthrough: Story = {
  args: { variant: "primary" },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", { name: "Create task" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    await expect(args.onPress).toHaveBeenCalledTimes(2);
  },
};

/** A pending (loading) button keeps its focus and ignores presses. */
export const LoadingIgnoresPresses: Story = {
  args: { variant: "primary", isPending: true },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button");
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    await userEvent.click(button);
    await expect(args.onPress).not.toHaveBeenCalled();
  },
};
