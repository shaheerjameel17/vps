import type { Meta, StoryObj } from "@storybook/react-vite";
import { MetricTile } from "@vps/ui";
import { expect, userEvent, within } from "storybook/test";
import { MetricTilePage, ProjectTiles, TileRow } from "./MetricTile";

const meta = {
  title: "Components/Metric tile",
  component: MetricTile,
  args: {
    label: "Hours used",
    value: "212",
    unit: "h",
    progress: { value: 66, valueLabel: "212 of 320 h" },
    detail: { label: "Approved and submitted time" },
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof MetricTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <MetricTilePage />,
};

export const Playground: Story = {
  render: (args) => (
    <TileRow>
      <MetricTile {...args} />
    </TileRow>
  ),
};

/** The tile is a named group with a meter; its detail is read when the info button has focus. */
export const Detail: Story = {
  render: () => <ProjectTiles />,
  play: async ({ canvasElement }) => {
    const tile = within(canvasElement).getByRole("group", { name: "Hours used" });
    await expect(tile).toHaveTextContent("212 of 320 h");
    await expect(within(tile).getByRole("meter")).toHaveAttribute(
      "aria-valuetext",
      "212 of 320 h",
    );
    await userEvent.tab();
    const about = within(tile).getByRole("button", { name: "About Hours used" });
    await expect(about).toHaveFocus();
    await within(document.body).findByRole("tooltip");
    await expect(about).toHaveAccessibleDescription(
      /^Approved and submitted time ?: Approved ?, 180 h ?; Submitted ?, 32 h$/,
    );
  },
};

/** Four in a row are equally tall, nothing is cut, and the pointer opens the detail anywhere. */
export const EqualHeight: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "Needs layout: jsdom measures every box as zero." },
  render: () => <ProjectTiles />,
  play: async ({ canvasElement }) => {
    const tiles = within(canvasElement).getAllByRole("group");
    await expect(tiles).toHaveLength(4);
    const rows = new Map<number, Set<number>>();
    for (const tile of tiles) {
      const { top, height } = tile.getBoundingClientRect();
      rows.set(top, (rows.get(top) ?? new Set()).add(Math.round(height)));
      for (const part of [tile, ...tile.querySelectorAll<HTMLElement>("span")]) {
        await expect(part.scrollWidth).toBeLessThanOrEqual(
          part.clientWidth || part.scrollWidth,
        );
      }
    }
    for (const heights of rows.values()) await expect(heights.size).toBe(1);
    // The info button's target covers the tile.
    const { left, bottom } = (tiles[0] as HTMLElement).getBoundingClientRect();
    const found = document.elementFromPoint(left + 20, bottom - 20);
    await expect(found).toBe(
      within(tiles[0] as HTMLElement).getByRole("button", { name: "About Hours used" }),
    );
  },
};
