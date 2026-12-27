import type { Meta, StoryObj } from "@storybook/react-vite";
import { List, ListRow, size } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  ListFrame,
  ListRowPage,
  ListRowStateMatrix,
  TaskRow,
  tasks,
  type Task,
  VpsTaskList,
} from "./ListRow";

const meta = {
  title: "Components/List row",
  component: ListRow,
  // Helpers other stories import, not stories.
  excludeStories: ["focused", "dataRows"],
  args: {
    id: "row",
    title: "Reconcile Q3 timesheets against the Northwind statement of work",
    isCurrent: false,
    isDisabled: false,
  },
  argTypes: {
    id: { control: false },
    title: { control: "text" },
    textValue: { control: "text" },
    isCurrent: { control: "boolean" },
    isDisabled: { control: "boolean" },
    leading: { control: false },
    meta: { control: false },
    trailing: { control: false },
    onAction: { control: false },
  },
} satisfies Meta<typeof ListRow>;

export default meta;
type Story = StoryObj<typeof meta>;

const task = (index: number) => tasks[index] as Task;

/** The rows of the list, without the band headers, which React Aria also gives role row. */
/** React Aria moves focus on the next frame in some modalities, so wait for it. */
export const focused = (element: HTMLElement) =>
  waitFor(() => expect(element).toHaveFocus());

export const dataRows = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]'),
];

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ListRowPage />,
};

/** Change the title, the name, current and disabled in the Controls panel. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <ListFrame>
      <List aria-label="Playground" selectionMode="multiple">
        <ListRow {...args} leading={undefined} trailing={undefined} onAction={fn()} />
        <TaskRow task={task(1)} />
        <TaskRow task={task(4)} />
      </List>
    </ListFrame>
  ),
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <ListRowStateMatrix />,
};

const onOpen = fn();

/** Two group bands by status, eight rows, one current and two checked. */
export const VpsTaskListStory: Story = {
  name: "VPS task list",
  parameters: { layout: "padded" },
  render: () => (
    <ListFrame>
      <VpsTaskList onAction={onOpen} />
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const list = view.getByRole("grid", { name: "Tasks" });
    const rows = dataRows(list);
    await expect(rows).toHaveLength(8);
    // Two groups, each with a named toggle and its count.
    await expect(view.getByRole("button", { name: "In progress 4" })).toBeVisible();
    await expect(view.getByRole("button", { name: "Todo 4" })).toBeVisible();
    // One current row, and it is not the same thing as checked.
    const current = rows.filter((row) => row.hasAttribute("aria-current"));
    await expect(current).toHaveLength(1);
    await expect(current[0]).toHaveAttribute("aria-current", "true");
    await expect(current[0]).toHaveAttribute("aria-selected", "false");
    // Two rows are checked.
    await expect(
      rows.filter((row) => row.getAttribute("aria-selected") === "true"),
    ).toHaveLength(2);
    // Each row is named by its whole story, and the people are named.
    await expect(
      within(list).getByRole("row", {
        name: /^Draft the change order for the Harbour audit scope extension, In progress, Urgent priority, Contract, Due 11 Dec, soon, Assigned to Grace Hopper, Alan Turing$/,
      }),
    ).toBeVisible();
    await expect(within(list).getByRole("img", { name: "Ada Lovelace" })).toBeVisible();
    await expect(within(list).getByRole("img", { name: "3 more" })).toBeVisible();
  },
};

/** Arrows, Home and End move between rows across groups; Space checks; Enter runs the action. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ListFrame>
      <VpsTaskList onAction={onOpen} defaultSelectedKeys={[]} />
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    onOpen.mockClear();
    const view = within(canvasElement);
    const rows = dataRows(view.getByRole("grid", { name: "Tasks" }));
    const row = (index: number) => rows[index] as HTMLElement;
    const selected = () =>
      rows.filter((one) => one.getAttribute("aria-selected") === "true").length;

    row(0).focus();
    await focused(row(0));
    await userEvent.keyboard("{ArrowDown}");
    await focused(row(1));
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await focused(row(3));
    // The next row is in the other group: the arrow crosses the band.
    await userEvent.keyboard("{ArrowDown}");
    await focused(row(4));
    await userEvent.keyboard("{ArrowUp}");
    await focused(row(3));
    await userEvent.keyboard("{End}");
    await focused(row(7));
    await userEvent.keyboard("{Home}");
    await focused(row(0));

    // J and K move like the arrows, X checks like Space, and an app's letter moves nothing.
    await userEvent.keyboard("j");
    await focused(row(1));
    await userEvent.keyboard("x");
    await expect(row(1)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("x");
    await expect(row(1)).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("s");
    await expect(row(1)).toHaveFocus();
    await userEvent.keyboard("k");
    await focused(row(0));

    // Space checks and unchecks the focused row; the count of checked rows follows.
    await expect(selected()).toBe(0);
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard(" ");
    await expect(row(1)).toHaveAttribute("aria-selected", "true");
    await expect(selected()).toBe(1);
    await userEvent.keyboard(" ");
    await expect(row(1)).toHaveAttribute("aria-selected", "false");
    await expect(selected()).toBe(0);

    // Enter runs the row's action (React Aria does this while no row is checked) and makes it the current row.
    await userEvent.keyboard("{ArrowDown}");
    await focused(row(2));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith("t3"));
    await waitFor(() => expect(row(2)).toHaveAttribute("aria-current", "true"));
    await expect(row(1)).not.toHaveAttribute("aria-current");
    // Opening a row does not check it.
    await expect(row(2)).toHaveAttribute("aria-selected", "false");
  },
};

/** The checkbox checks; Shift+click on a row checks the range from the last one checked. */
export const CheckingRows: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ListFrame>
      <VpsTaskList onAction={onOpen} defaultSelectedKeys={[]} defaultCurrent="" />
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    onOpen.mockClear();
    const view = within(canvasElement);
    const list = view.getByRole("grid", { name: "Tasks" });
    const rows = dataRows(list);
    const row = (index: number) => rows[index] as HTMLElement;
    const checked = () =>
      rows.filter((one) => one.getAttribute("aria-selected") === "true");

    // One instance keeps the Shift key down between the calls that follow.
    const user = userEvent.setup();
    await expect(checked()).toHaveLength(0);
    // With nothing checked, a press opens the row and checks nothing.
    await user.click(row(6));
    await expect(onOpen).toHaveBeenCalledWith("t7");
    await expect(checked()).toHaveLength(0);
    onOpen.mockClear();
    // The checkbox has a name and checks its row without opening it.
    const boxes = within(list).getAllByRole("checkbox");
    await expect(boxes).toHaveLength(8);
    await user.click(boxes[1] as HTMLElement);
    await expect(row(1)).toHaveAttribute("aria-selected", "true");
    await expect(onOpen).not.toHaveBeenCalled();
    // Shift+click a row further down: every row between them is checked.
    await user.keyboard("{Shift>}");
    await user.click(row(4));
    await user.keyboard("{/Shift}");
    await expect(checked().map((one) => rows.indexOf(one))).toEqual([1, 2, 3, 4]);
    // Once rows are checked, a press toggles a row instead of opening it.
    await user.click(row(6));
    await expect(onOpen).not.toHaveBeenCalled();
    await expect(row(6)).toHaveAttribute("aria-selected", "true");
    await user.click(row(6));
    await expect(row(6)).toHaveAttribute("aria-selected", "false");
    // Shift+Arrow extends from the focused row.
    row(5).focus();
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await expect(row(6)).toHaveAttribute("aria-selected", "true");
  },
};

/** A long title is cut with an ellipsis, and the full text stays in the name and the title. */
export const LongTitle: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom reports every scroll and client width as 0, so truncation cannot be measured.",
  },
  render: () => (
    <ListFrame width={size.overlay["dialog-sm"]}>
      <List aria-label="Long title">
        <TaskRow task={task(7)} />
      </List>
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const full = task(7).title;
    const row = view.getByRole("row", { name: new RegExp(`^${full}`) });
    const title = row.querySelector(".vps-list-row__title") as HTMLElement;
    await expect(title).toHaveTextContent(full);
    await expect(title).toHaveAttribute("title", full);
    await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    await expect(getComputedStyle(title).textOverflow).toBe("ellipsis");
    // The trailing slot keeps its room: the date chip is still whole.
    await expect(within(row).getByText("14 Dec")).toBeVisible();
  },
};

/** A disabled row is skipped by the arrows, cannot be checked, and says so. */
export const DisabledRow: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ListFrame>
      <List aria-label="Disabled" selectionMode="multiple">
        <TaskRow task={task(0)} />
        <TaskRow task={task(1)} isDisabled />
        <TaskRow task={task(2)} />
      </List>
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    const rows = dataRows(canvasElement);
    await expect(rows[1]).toHaveAttribute("aria-disabled", "true");
    (rows[0] as HTMLElement).focus();
    await userEvent.keyboard("{ArrowDown}");
    await focused(rows[2] as HTMLElement);
    await userEvent.click(rows[1] as HTMLElement);
    await expect(rows[1]).not.toHaveAttribute("aria-selected", "true");
  },
};

/** Without checking the rows have no checkbox, and Space does nothing. */
export const NoSelection: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ListFrame>
      <VpsTaskList selectionMode="none" defaultSelectedKeys={[]} />
    </ListFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await expect(view.queryAllByRole("checkbox")).toHaveLength(0);
    const rows = dataRows(canvasElement);
    await expect(rows[0]).not.toHaveAttribute("aria-selected");
  },
};
