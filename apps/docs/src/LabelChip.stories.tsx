import type { Meta, StoryObj } from "@storybook/react-vite";
import { LabelChip } from "@vps/ui";
import { labelChipColors } from "@vps/ui/internal";
import { expect, within } from "storybook/test";
import { LabelChipPage, LabelChipSurfaceMatrix } from "./LabelChip";

const meta = {
  title: "Components/Label chip",
  component: LabelChip,
  args: { children: "Design", color: "1" },
  argTypes: {
    children: { control: "text", name: "text" },
    color: { control: "select", options: labelChipColors },
  },
} satisfies Meta<typeof LabelChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <LabelChipPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const SurfaceMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <LabelChipSurfaceMatrix />,
};

/** The chip is text, not a control: it has no role and takes no focus. */
export const StaticText: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Design")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};
