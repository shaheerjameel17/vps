import type { Meta, StoryObj } from "@storybook/react-vite";
import { Skeleton } from "@vps/ui";
import { expect, within } from "storybook/test";
import { SkeletonPage } from "./Skeleton";

const meta = {
  title: "Components/Skeleton",
  component: Skeleton,
  args: { label: "tasks in Todo", shape: "list", rows: 3 },
  argTypes: {
    label: { control: "text" },
    shape: { control: "inline-radio", options: ["list", "table"] },
    rows: { control: { type: "number", min: 1, max: 12 } },
  },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SkeletonPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

/** List shape: named img, decorative rows hidden, does not announce itself. */
export const ListShape: Story = {
  parameters: { layout: "padded" },
  args: { label: "tasks in Todo", shape: "list", rows: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("img", { name: "Loading tasks in Todo" }),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole("status")).toBeNull();
    const rows = canvasElement.querySelectorAll(".vps-skeleton-row");
    await expect(rows).toHaveLength(2);
    for (const row of rows) {
      await expect(row).toHaveAttribute("aria-hidden", "true");
      await expect(row).toHaveAttribute("data-shape", "list");
    }
  },
};

/** Table shape: four placeholder cells per row. */
export const TableShape: Story = {
  parameters: { layout: "padded" },
  args: { label: "people", shape: "table", rows: 3 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("img", { name: "Loading people" })).toBeInTheDocument();
    await expect(canvas.queryByRole("status")).toBeNull();
    const rows = canvasElement.querySelectorAll(".vps-skeleton-row");
    await expect(rows).toHaveLength(3);
    for (const row of rows) {
      await expect(row).toHaveAttribute("aria-hidden", "true");
      await expect(row).toHaveAttribute("data-shape", "table");
    }
  },
};
