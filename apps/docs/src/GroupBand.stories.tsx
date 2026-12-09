import type { Meta, StoryObj } from "@storybook/react-vite";
import { GroupBand, List, TaskStatusIcon } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { GroupBandPage, GroupBandStateMatrix, ScrollingTaskList } from "./GroupBand";
import { ListFrame, TaskRow, tasks, VpsTaskList } from "./ListRow";

const dataRows = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]'),
];

const meta = {
  title: "Components/Group band",
  component: GroupBand,
  args: {
    label: "In progress",
    count: 4,
    defaultExpanded: true,
    isSticky: false,
    headingLevel: 3,
  },
  argTypes: {
    label: { control: "text" },
    count: { control: "number" },
    isExpanded: { control: "boolean" },
    defaultExpanded: { control: "boolean" },
    isSticky: { control: "boolean" },
    headingLevel: { control: "inline-radio", options: [2, 3, 4, 5] },
    glyph: { control: false },
    children: { control: false },
    onExpandedChange: { control: false },
  },
} satisfies Meta<typeof GroupBand>;

export default meta;
type Story = StoryObj<typeof meta>;

const first = tasks[0] as (typeof tasks)[number];
const second = tasks[1] as (typeof tasks)[number];

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <GroupBandPage />,
};

/** Change the label, the count, open or closed, sticky and the heading level. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <ListFrame>
      <List aria-label="Playground" selectionMode="none">
        <GroupBand {...args} glyph={<TaskStatusIcon status="in_progress" decorative />}>
          <TaskRow task={first} />
          <TaskRow task={second} />
        </GroupBand>
      </List>
    </ListFrame>
  ),
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <GroupBandStateMatrix />,
};

/** Enter and Space collapse and expand; aria-expanded and aria-controls follow; the count stays. */
export const CollapseAndExpand: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ListFrame>
      <VpsTaskList selectionMode="none" defaultSelectedKeys={[]} />
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const band = view.getByRole("button", { name: "In progress 4" });
    await expect(band).toHaveAttribute("aria-expanded", "true");
    const controls = band.getAttribute("aria-controls") ?? "";
    await expect(controls).not.toBe("");
    await expect(canvasElement.querySelector(`[id="${controls}"]`)).not.toBeNull();
    // The band sits in a heading, so the groups can be found by heading.
    await expect(
      view.getByRole("heading", { name: "In progress 4", level: 3 }),
    ).toBeVisible();
    await expect(dataRows(canvasElement)).toHaveLength(8);

    band.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(band).toHaveAttribute("aria-expanded", "false"));
    await waitFor(() => expect(dataRows(canvasElement)).toHaveLength(4));
    // The count still says how many the group holds.
    await expect(band).toHaveTextContent("4");
    await userEvent.keyboard(" ");
    await waitFor(() => expect(band).toHaveAttribute("aria-expanded", "true"));
    await waitFor(() => expect(dataRows(canvasElement)).toHaveLength(8));
    await userEvent.click(band);
    await waitFor(() => expect(band).toHaveAttribute("aria-expanded", "false"));
  },
};

/** The page holds the state: the band asks, the page answers. */
export const Controlled: Story = {
  parameters: { layout: "padded" },
  render: function Render() {
    const [open, setOpen] = useState(false);
    const onChange = fn(setOpen);
    return (
      <>
        <ListFrame>
          <List aria-label="Controlled" selectionMode="none">
            <GroupBand
              label="Todo"
              count={1}
              isExpanded={open}
              onExpandedChange={onChange}
              glyph={<TaskStatusIcon status="todo" decorative />}
            >
              <TaskRow task={first} />
            </GroupBand>
          </List>
        </ListFrame>
        <p data-testid="state">The page holds the group {open ? "open" : "closed"}.</p>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const band = view.getByRole("button", { name: "Todo 1" });
    await expect(band).toHaveAttribute("aria-expanded", "false");
    await expect(dataRows(canvasElement)).toHaveLength(0);
    await userEvent.click(band);
    await expect(band).toHaveAttribute("aria-expanded", "true");
    await expect(view.getByTestId("state")).toHaveTextContent("open.");
    await waitFor(() => expect(dataRows(canvasElement)).toHaveLength(1));
  },
};

/** A sticky band stays at the top of the list while its rows scroll under it. */
export const Sticky: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout and scrolling: jsdom has no scroll sizes or sticky positioning.",
  },
  render: () => <ScrollingTaskList />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const list = view.getByRole("grid", { name: "Scrolling tasks" });
    const band = view.getByRole("button", { name: "In progress 12" });
    await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    list.scrollTop = 200;
    await waitFor(() => expect(list.scrollTop).toBeGreaterThan(100));
    const top = list.getBoundingClientRect().top;
    const bandTop = band.getBoundingClientRect().top;
    // The band is still inside the list's top edge, within the header's own padding.
    await expect(bandTop - top).toBeLessThan(12);
    await expect(bandTop - top).toBeGreaterThanOrEqual(0);
    // The second band has not reached the top yet, so it has not stuck.
    await expect(
      view.getByRole("button", { name: "Todo 12" }).getBoundingClientRect().top,
    ).toBeGreaterThan(bandTop);
  },
};

/** Without isSticky the band scrolls away with its rows. */
export const NotSticky: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout and scrolling: jsdom has no scroll sizes or element positions.",
  },
  render: () => <ScrollingTaskList isSticky={false} />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const list = view.getByRole("grid", { name: "Scrolling tasks" });
    const band = view.getByRole("button", { name: "In progress 12" });
    list.scrollTop = 200;
    await waitFor(() => expect(list.scrollTop).toBeGreaterThan(100));
    await expect(band.getBoundingClientRect().bottom).toBeLessThan(
      list.getBoundingClientRect().top,
    );
  },
};

/** Arrows cross a band, and skip the rows of a closed group. */
export const ArrowsCrossBands: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ListFrame>
      <List aria-label="Groups" selectionMode="none">
        <GroupBand label="One" count={1}>
          <TaskRow task={first} />
        </GroupBand>
        <GroupBand label="Two" count={1} defaultExpanded={false}>
          <TaskRow task={second} />
        </GroupBand>
        <GroupBand label="Three" count={1}>
          <TaskRow task={tasks[4] as (typeof tasks)[number]} />
        </GroupBand>
      </List>
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    const rows = dataRows(canvasElement);
    await expect(rows).toHaveLength(2);
    (rows[0] as HTMLElement).focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(rows[1]).toHaveFocus());
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(rows[0]).toHaveFocus());
  },
};
