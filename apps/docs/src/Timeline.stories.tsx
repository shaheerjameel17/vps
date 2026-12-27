import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  parseBusinessDate,
  SegmentedControl,
  Timeline,
  type TimelineProps,
  type TimelineScale,
  VultoProvider,
} from "@vps/ui";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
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

/** A range that starts one day later with every press, on a scale of choice. */
function MovingStart(props: TimelineProps) {
  const [offset, setOffset] = useState(0);
  const [scale, setScale] = useState<TimelineScale>("week");
  const dayFrom = (days: number) =>
    parseBusinessDate(
      new Date(Date.UTC(2027, 7, 1 + days)).toISOString().slice(0, 10),
    ) as TimelineProps["startDate"];
  return (
    <>
      <SegmentedControl
        aria-label="Scale"
        items={[
          { id: "week", label: "Week" },
          { id: "month", label: "Month" },
          { id: "quarter", label: "Quarter" },
        ]}
        selectedKey={scale}
        onSelectionChange={(key) => {
          setScale(key as TimelineScale);
          setOffset(0);
        }}
      />
      <Button onPress={() => setOffset(offset + 1)}>Start a day later</Button>
      <Timeline
        {...props}
        startDate={dayFrom(offset)}
        endDate={dayFrom(offset + 300)}
        scale={scale}
      />
    </>
  );
}

/** Every label that is drawn is whole, and is where the visible part of its month starts. */
function clippedLabels(frame: HTMLElement): string[] {
  const isRtl = getComputedStyle(frame).direction === "rtl";
  const corner = frame.querySelector(".vps-timeline__corner") as HTMLElement;
  const near = frame.getBoundingClientRect().left + frame.clientLeft;
  const start = isRtl ? near : corner.getBoundingClientRect().right;
  const end = isRtl ? corner.getBoundingClientRect().left : near + frame.clientWidth;
  const wrong: string[] = [];
  for (const part of frame.querySelectorAll(".vps-timeline__part")) {
    const month = part.getBoundingClientRect();
    const [left, right] = [Math.max(month.left, start), Math.min(month.right, end)];
    const labels = [...part.querySelectorAll(".vps-timeline__part-text")];
    const drawn = labels.find(
      (label) => getComputedStyle(label).visibility === "visible",
    );
    if (drawn && right > left) {
      const box = drawn.getBoundingClientRect();
      const isWhole = box.left >= left - 1 && box.right <= right + 1;
      const isAtStart = Math.abs(isRtl ? box.right - right : box.left - left) <= 1;
      if (!isWhole || !isAtStart)
        wrong.push(`${drawn.textContent} at ${frame.scrollLeft}`);
    }
    // Without a label, not even the shortest fits.
    const shortest = labels.at(-1);
    if (!drawn && shortest && shortest.getBoundingClientRect().width < right - left)
      wrong.push(`no ${shortest.textContent} at ${frame.scrollLeft}`);
  }
  return wrong;
}

/** Scrolls the timeline by so much from its start, and says which labels are cut off there. */
function clippedAt(canvas: HTMLElement, distance: number): string[] {
  const frame = canvas.querySelector(".vps-timeline__scroll") as HTMLElement;
  frame.scrollLeft = getComputedStyle(frame).direction === "rtl" ? -distance : distance;
  // The browser sends the event with the next frame; this does not wait for it.
  fireEvent.scroll(frame);
  return clippedLabels(frame);
}

/** The label of a month is never cut off, whatever day the range starts on or is scrolled to. */
export const MonthLabels: Story = {
  name: "Month labels",
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "Needs layout: jsdom has no widths to measure." },
  args: { groups: undefined, rows: [{ id: "a", label: "Ada Berg" }], closedDays: [] },
  render: (args) => <MovingStart {...args} />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const later = view.getByRole("button", { name: "Start a day later" });
    for (const scale of ["Week", "Month", "Quarter"]) {
      await userEvent.click(view.getByRole("radio", { name: scale }));
      const wrong: string[] = [];
      for (let day = 1; day <= 31; day += 1) {
        // The first month, whole and in part, and the second.
        for (const left of [0, 9, 23, 41, 97, 180])
          wrong.push(
            ...clippedAt(canvasElement, left).map((text) => `day ${day}: ${text}`),
          );
        await userEvent.click(later);
      }
      for (let left = 0; left < 400; left += 3)
        wrong.push(...clippedAt(canvasElement, left));
      await expect({ scale, wrong }).toEqual({ scale, wrong: [] });
    }
  },
};

/** The same in Arabic: the months run from the right, and their names are longer. */
export const MonthLabelsRightToLeft: Story = {
  ...MonthLabels,
  name: "Month labels, right to left",
  render: (args) => (
    <VultoProvider locale="ar-EG">
      <div dir="rtl">
        <MovingStart {...args} />
      </div>
    </VultoProvider>
  ),
  play: async ({ canvasElement }) => {
    const wrong: string[] = [];
    for (let left = 0; left < 400; left += 3)
      wrong.push(...clippedAt(canvasElement, left));
    await expect(wrong).toEqual([]);
  },
};
