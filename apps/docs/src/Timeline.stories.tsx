import type { Meta, StoryObj } from "@storybook/react-vite";
import { Timeline } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  allocationGroups,
  manyDeliverables,
  manyPeople,
  planGroups,
  publicHolidays,
  timelineEnd,
  TimelineFrame,
  TimelinePage,
  timelineStart,
} from "./Timeline";

const meta = {
  title: "Patterns/Timeline",
  component: Timeline,
  args: {
    "aria-label": "Northwind Portal plan",
    rowLabel: "Deliverable",
    startDate: timelineStart,
    endDate: timelineEnd,
    closedDays: publicHolidays,
    groups: planGroups,
    scale: "week",
    onAction: fn(),
    onRowAction: fn(),
    onFocusedKeyChange: fn(),
  },
  argTypes: {
    scale: { control: "inline-radio", options: ["week", "month", "quarter"] },
    isPending: { control: "boolean" },
    startDate: { control: "text" },
    endDate: { control: "text" },
    rows: { control: false },
    groups: { control: false },
    closedDays: { control: false },
    labels: { control: false },
    renderEmptyState: { control: false },
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Timeline>;

export default meta;
type Story = StoryObj<typeof meta>;

const allocations = {
  "aria-label": "Allocations",
  rowLabel: "Person",
  groups: allocationGroups,
} satisfies Story["args"];

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <TimelinePage />,
};

export const ProjectPlan: Story = {};
export const Allocations: Story = { args: allocations };
export const Months: Story = { args: { ...allocations, scale: "month" } };
export const Quarters: Story = { args: { ...allocations, scale: "quarter" } };
export const Loading: Story = { args: { isPending: true, loadingLabel: "plan" } };
export const Empty: Story = { args: { groups: [] } };

/** 200 read-only rows, from the first to the last and to a bar, by keyboard alone. */
export const TwoHundredRows: Story = {
  args: { groups: manyDeliverables(200) },
  render: (args) => (
    <TimelineFrame>
      <Timeline {...args} />
    </TimelineFrame>
  ),
  play: async ({ args, canvasElement }) => {
    const grid = within(canvasElement).getByRole("grid", {
      name: "Northwind Portal plan",
    });
    const row = (number: number) =>
      within(grid).getByRole("row", { name: `Deliverable ${number}` });
    await expect(grid.querySelectorAll(".vps-timeline__row--data")).toHaveLength(200);
    await userEvent.tab();
    await expect(row(1)).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}j{ArrowDown}k");
    await expect(row(3)).toHaveFocus();
    await expect(args.onFocusedKeyChange).toHaveBeenLastCalledWith("d3");
    // Across a phase's end, and to the last row.
    await userEvent.keyboard("{PageDown}");
    await expect(row(13)).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect(row(200)).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onRowAction).toHaveBeenLastCalledWith("d200");
    await userEvent.keyboard("{ArrowRight}");
    await expect(
      within(grid).getByRole("gridcell", { name: /^Deliverable 200, / }),
    ).toHaveFocus();
    // Focus on a bar still counts as focus in its row.
    await expect(args.onFocusedKeyChange).toHaveBeenLastCalledWith("d200");
    // One tab stop, so the next Tab leaves the timeline.
    await userEvent.tab();
    await expect(grid).not.toContainElement(document.activeElement as HTMLElement);
    await expect(args.onFocusedKeyChange).toHaveBeenLastCalledWith(null);
  },
};

/** In a frame with a height, the header stays and the focused row is never under it. */
export const ScrollingFrame: Story = {
  ...TwoHundredRows,
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "Needs layout: jsdom does not scroll." },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector(".vps-timeline__scroll") as HTMLElement;
    const header = canvasElement.querySelector(".vps-timeline__header") as HTMLElement;
    const top = header.getBoundingClientRect().top;
    const isInView = async (key: string) => {
      const row = canvasElement.querySelector(`[data-key="${key}"]`) as HTMLElement;
      await expect(row).toHaveFocus();
      const box = row.getBoundingClientRect();
      await expect(box.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom);
      await expect(box.bottom).toBeLessThanOrEqual(frame.getBoundingClientRect().bottom);
      await expect(header.getBoundingClientRect().top).toBeCloseTo(top, 0);
    };
    await userEvent.tab();
    await userEvent.keyboard("{End}");
    await isInView("d200");
    await userEvent.keyboard("{PageUp}{PageUp}{ArrowUp}");
    await isInView("d179");
    await userEvent.keyboard("{Home}");
    await isInView("d1");
  },
};

/** 50 people with four bars each: every bar is reached and opened by keyboard alone. */
export const FiftyRows: Story = {
  args: { ...allocations, groups: undefined, rows: manyPeople(50) },
  render: (args) => (
    <TimelineFrame>
      <Timeline {...args} />
    </TimelineFrame>
  ),
  play: async ({ args, canvasElement }) => {
    const grid = within(canvasElement).getByRole("grid", { name: "Allocations" });
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await expect(document.activeElement).toHaveAttribute("data-key", "r1-1");
    const card = await within(document.body).findByRole("tooltip");
    await expect(card).toHaveTextContent("Northwind Portal");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    await expect(document.activeElement).toHaveAttribute("data-key", "r1-3");
    await userEvent.keyboard("{Enter}");
    await expect(args.onAction).toHaveBeenLastCalledWith("r1-3", "r1");
    await userEvent.keyboard("{Home}{ArrowLeft}");
    await expect(document.activeElement).toHaveAttribute("data-key", "r1");
    // Down from a bar goes to the next row, and End on a row to the last one.
    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    await expect(document.activeElement).toHaveAttribute("data-key", "r2");
    await userEvent.keyboard("{End}{ArrowRight}{End}");
    await expect(document.activeElement).toHaveAttribute("data-key", "r50-4");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("tooltip")).toBeNull());
    await expect(grid).toContainElement(document.activeElement as HTMLElement);
  },
};

/** The pointer: a card on hover, a press on a bar, and a press on a row's label. */
export const Pointer: Story = {
  args: allocations,
  play: async ({ args, canvasElement }) => {
    const view = within(canvasElement);
    const bar = view.getByRole("gridcell", { name: /^Brightline Web, Dates 14 Dec/ });
    await expect(bar).toHaveAccessibleName(
      "Brightline Web, Dates 14 Dec to 15 Jan, Status Tentative, Load 50%",
    );
    await userEvent.hover(bar);
    const card = await within(document.body).findByRole("tooltip");
    await expect(card).toHaveTextContent("Tentative");
    await userEvent.click(bar);
    await expect(args.onAction).toHaveBeenLastCalledWith("amina-brt", "p-amina");
    await expect(bar).toHaveFocus();
    await userEvent.click(view.getByText("Bilal Ahmed"));
    await expect(args.onRowAction).toHaveBeenLastCalledWith("p-bilal");
  },
};

/** The places are right on screen: a bar is as long as its days, and nothing covers another. */
export const Layout: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "Needs layout: jsdom has no widths to measure." },
  args: allocations,
  play: async ({ canvasElement }) => {
    const box = (key: string) =>
      (
        canvasElement.querySelector(`[data-key="${key}"]`) as HTMLElement
      ).getBoundingClientRect();
    const track = canvasElement.querySelector(".vps-timeline__layer") as HTMLElement;
    // 13 weeks of five days. Tue 1 Dec to Fri 18 Dec is 14 of them.
    const oneDay = track.getBoundingClientRect().width / 65;
    await expect(box("amina-nwh").width).toBeCloseTo(oneDay * 14, 0);
    await expect(box("amina-brt").width).toBeCloseTo(oneDay * 25, 0);
    // The overlapping bars are on lines of their own, inside the row.
    await expect(box("amina-brt").top).toBeGreaterThanOrEqual(box("amina-nwh").bottom);
    await expect(box("amina-over").bottom).toBeLessThanOrEqual(box("p-amina").bottom);
    // A bar that is focused from the far side comes clear of the sticky labels.
    const frame = canvasElement.querySelector(".vps-timeline__scroll") as HTMLElement;
    const label = canvasElement.querySelector(".vps-timeline__label") as HTMLElement;
    frame.scrollLeft = frame.scrollWidth;
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await expect(box("amina-nwh").left).toBeGreaterThanOrEqual(
      label.getBoundingClientRect().right,
    );
  },
};
