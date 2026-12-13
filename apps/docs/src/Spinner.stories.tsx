import type { Meta, StoryObj } from "@storybook/react-vite";
import { Spinner, space } from "@vps/ui";
import { expect, within } from "storybook/test";
import { SpinnerPage } from "./Spinner";

const meta = {
  title: "Components/Spinner",
  component: Spinner,
  args: { label: "the estimate", size: "md" },
  argTypes: {
    label: { control: "text" },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
  },
} satisfies Meta<typeof Spinner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SpinnerPage />,
};

export const Playground: Story = { parameters: { layout: "centered" } };

/** Small spinner for a table cell: named img, hidden SVG, does not announce itself. */
export const Small: Story = {
  parameters: { layout: "centered" },
  args: { label: "the estimate", size: "sm" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("img", { name: "Loading the estimate" }),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole("status")).toBeNull();
    const svg = canvasElement.querySelector(".vps-spinner");
    await expect(svg).toHaveAttribute("aria-hidden", "true");
    await expect(svg).toHaveAttribute("data-size", "sm");
  },
};

/** All spinner sizes side by side. */
export const Sizes: Story = {
  parameters: { layout: "centered" },
  render: () => (
    <div style={{ display: "flex", gap: space["12"], alignItems: "center" }}>
      <Spinner label="small item" size="sm" />
      <Spinner label="medium item" size="md" />
      <Spinner label="large item" size="lg" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("img", { name: "Loading small item" }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("img", { name: "Loading medium item" }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("img", { name: "Loading large item" }),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole("status")).toBeNull();
  },
};
