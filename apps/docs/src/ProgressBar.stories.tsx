import type { Meta, StoryObj } from "@storybook/react-vite";
import { ProgressBar } from "@vps/ui";
import { statusLabelTones } from "@vps/ui/internal";
import { expect, within } from "storybook/test";
import { FieldFrame } from "./component-page";
import { ProgressBarPage } from "./ProgressBar";

const meta = {
  title: "Components/Progress bar",
  component: ProgressBar,
  args: { "aria-label": "Hours budget", value: 66, valueLabel: "212 of 320 h" },
  argTypes: {
    value: { control: { type: "range", min: 0, max: 200 } },
    tone: { control: "select", options: statusLabelTones },
  },
  parameters: { layout: "padded" },
  render: (args) => (
    <FieldFrame>
      <ProgressBar {...args} />
    </FieldFrame>
  ),
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ProgressBarPage />,
};

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const bar = within(canvasElement).getByRole("meter", { name: "Hours budget" });
    await expect(bar).toHaveAttribute("aria-valuenow", "66");
    await expect(bar).toHaveAttribute("aria-valuetext", "212 of 320 h");
    await expect(bar).toHaveTextContent("212 of 320 h");
  },
};

/** Past 100% the maximum moves with the value, and the words say how much is over. */
export const OverTheLimit: Story = {
  args: { value: 125, valueLabel: "250 of 200 h" },
  play: async ({ canvasElement }) => {
    const bar = within(canvasElement).getByRole("meter", { name: "Hours budget" });
    await expect(bar).toHaveAttribute("aria-valuenow", "125");
    await expect(bar).toHaveAttribute("aria-valuemax", "125");
    await expect(bar).toHaveAttribute("aria-valuetext", "250 of 200 h, 25% over");
  },
};
