import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChevronDown, ChevronUp, IconButton, ListFilter, Plus, Search, X } from "@vps/ui";
import { buttonSizes, buttonVariants } from "@vps/ui/internal";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { IconButtonPage, IconButtonStateMatrix } from "./IconButton";

const icons = { Plus, Search, ListFilter, X, ChevronUp, ChevronDown };

const meta = {
  title: "Components/Icon button",
  component: IconButton,
  args: { icon: Plus, label: "Create task", shortcut: "C", onPress: fn() },
  argTypes: {
    icon: { control: "select", options: Object.keys(icons), mapping: icons },
    variant: { control: "select", options: buttonVariants },
    size: { control: "inline-radio", options: buttonSizes },
    tooltipPlacement: {
      control: "inline-radio",
      options: ["top", "bottom", "start", "end"],
    },
    isDisabled: { control: "boolean" },
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <IconButtonPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  args: { tooltipPlacement: "bottom" },
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <IconButtonStateMatrix />,
};

/** Tab opens the tooltip with the name and keycap; Escape closes it; Space presses. */
export const KeyboardWalkthrough: Story = {
  args: { tooltipPlacement: "bottom" },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", { name: "Create task" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    const tooltip = await within(document.body).findByRole("tooltip");
    await expect(tooltip).toHaveTextContent("Create task");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("tooltip")).toBeNull());
    await expect(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};
