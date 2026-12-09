import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, PopoverTrigger } from "@vps/ui";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { PopoverBody, PopoverPage, PopoverSurfaceSpecimen, placements } from "./Popover";

const meta = {
  title: "Components/Popover",
  component: PopoverTrigger,
  args: {
    trigger: <Button>Reminders</Button>,
    label: "Reminders",
    placement: "bottom start",
    children: <PopoverBody />,
  },
  argTypes: {
    trigger: { control: false },
    children: { control: false },
    label: { control: "text" },
    placement: { control: "select", options: [...placements] },
  },
} satisfies Meta<typeof PopoverTrigger>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PopoverPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ minBlockSize: "var(--size-overlay-dialog-sm)" }}>
        <Story />
      </div>
    ),
  ],
};

export const Surface: Story = {
  parameters: { layout: "padded" },
  render: () => <PopoverSurfaceSpecimen />,
};

/** The card held open. */
export const Open: Story = {
  args: { defaultOpen: true },
  decorators: Playground.decorators ?? [],
};

/** Enter opens the popover and moves focus in; Escape closes it and returns focus. */
export const KeyboardWalkthrough: Story = {
  decorators: Playground.decorators ?? [],
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Reminders" });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{Enter}");
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Reminders",
    });
    await expect(dialog).toBeInTheDocument();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    // React Aria puts focus back on the frame after the overlay is gone.
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
