import type { Meta, StoryObj } from "@storybook/react-vite";
import { EmptyState } from "@vps/ui";
import { expect, within } from "storybook/test";
import { StatesPage } from "./States";

const meta = {
  title: "Components/Empty, loading and error states",
  component: EmptyState,
} satisfies Meta<typeof EmptyState>;

export default meta;
// The page takes no arguments: the three components have their own live controls.
type Story = StoryObj;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <StatesPage />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("table", { name: "Which to use when" })).toBeVisible();
  },
};
