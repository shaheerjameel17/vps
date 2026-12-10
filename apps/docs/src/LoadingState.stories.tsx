import type { Meta, StoryObj } from "@storybook/react-vite";
import { LoadingState, Skeleton, Spinner } from "@vps/ui";
import { loadingShapes } from "@vps/ui/internal";
import { expect, within } from "storybook/test";
import { LoadingStatePage } from "./LoadingState";
import { Frame, TaskList } from "./states-examples";

const meta = {
  title: "Components/Loading state",
  component: LoadingState,
  args: { label: "tasks", shape: "list", rows: 6 },
  argTypes: {
    label: { control: "text" },
    shape: { control: "inline-radio", options: loadingShapes },
    rows: { control: { type: "number", min: 1, max: 12 } },
  },
} satisfies Meta<typeof LoadingState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <LoadingStatePage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

/** One busy area, hidden drawing, one polite announcement. */
export const Announced: Story = {
  parameters: { layout: "padded" },
  play: async ({ canvasElement }) => {
    const body = within(document.body);
    await expect(await body.findByText("Loading tasks")).toBeInTheDocument();
    await expect(body.getAllByRole("status")).toHaveLength(1);
    await expect(within(canvasElement).queryByRole("alert")).toBeNull();
    await expect(canvasElement.querySelectorAll('[aria-busy="true"]')).toHaveLength(1);
    const rows = canvasElement.querySelectorAll(".vps-skeleton-row");
    await expect(rows).toHaveLength(6);
    for (const row of rows) await expect(row).toHaveAttribute("aria-hidden", "true");
  },
};

/** A small area: the spinner, no skeleton. */
export const SmallArea: Story = {
  parameters: { layout: "padded" },
  args: { label: "comments", shape: "spinner" },
  play: async ({ canvasElement }) => {
    const body = within(document.body);
    const canvas = within(canvasElement);
    await expect(await body.findByText("Loading comments")).toBeInTheDocument();
    await expect(canvas.queryByRole("progressbar")).toBeNull();
    await expect(canvasElement.querySelector(".vps-spinner")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(canvasElement.querySelector(".vps-skeleton-row")).toBeNull();
  },
};

/** One part of a view loading on its own: each is named, and neither speaks up. */
export const Parts: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Frame>
      <Skeleton label="tasks in Todo" rows={2} />
      <Spinner label="the estimate" size="sm" />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("img", { name: "Loading tasks in Todo" }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("img", { name: "Loading the estimate" }),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole("status")).toBeNull();
    await expect(canvasElement.querySelectorAll(".vps-skeleton-row")).toHaveLength(2);
  },
};

const reason = "Row heights need layout, which jsdom does not have.";

/** A skeleton row is exactly as high as the row it stands in for, in both densities. */
export const RowHeights: Story = {
  parameters: { layout: "padded", ciSkipJsdom: reason },
  tags: ["ci-skip-jsdom"],
  render: () => (
    <Frame>
      <LoadingState label="tasks" shape="list" rows={1} />
      <LoadingState label="people" shape="table" rows={1} />
      <TaskList />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const heights = [...canvasElement.querySelectorAll(".vps-skeleton-row")].map(
      (row) => row.getBoundingClientRect().height,
    );
    const row = canvasElement.querySelector(".vps-list-row");
    const expected = row?.getBoundingClientRect().height ?? 0;
    await expect(expected).toBeGreaterThan(0);
    await expect(heights).toEqual([expected, expected]);
  },
};
