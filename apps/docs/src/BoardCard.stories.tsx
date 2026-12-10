import type { Meta, StoryObj } from "@storybook/react-vite";
import { day } from "./day";
import { Board, BoardCard, BoardColumn, priorities, taskStatuses } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  boardTasks,
  BoardCardPage,
  CardFrame,
  TaskCard,
  type BoardTask,
} from "./BoardCard";
import { docsToday } from "./DateChip";

const meta = {
  title: "Components/Board card",
  component: BoardCard,
  args: {
    id: "card",
    taskKey: "NWH-131",
    title: "Reconcile Q3 timesheets against the Northwind statement of work",
    status: "todo",
    assignee: { name: "Ada Lovelace" },
    priority: "high",
    dueDate: day("2026-12-11"),
    today: docsToday,
    subtasks: { done: 2, total: 5 },
    estimateMinutes: 360,
    labels: [{ name: "Finance", color: "1" }],
    blockedReason: "",
    createdOn: day("2026-12-07"),
    isCurrent: false,
    isDisabled: false,
  },
  argTypes: {
    id: { control: false },
    taskKey: { control: "text" },
    title: { control: "text" },
    status: { control: "select", options: taskStatuses },
    assignee: { control: "object" },
    priority: { control: "select", options: priorities },
    dueDate: { control: "text" },
    today: { control: "text" },
    locale: { control: "text" },
    subtasks: { control: "object" },
    estimateMinutes: { control: "number" },
    labels: { control: "object" },
    blockedReason: { control: "text" },
    createdOn: { control: "text" },
    isCurrent: { control: "boolean" },
    isDisabled: { control: "boolean" },
    onAction: { control: false },
  },
} satisfies Meta<typeof BoardCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const onOpen = fn();

const focused = (element: Element) => waitFor(() => expect(element).toHaveFocus());
const task = (index: number) => boardTasks[index] as BoardTask;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <BoardCardPage />,
};

/** Change every value; clear a field to leave that part off the card. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <Board aria-label="Playground" onAction={fn()}>
      <BoardColumn status={args.status} name="Playground">
        <BoardCard {...args} />
      </BoardColumn>
    </Board>
  ),
};

/** The name is the key and title; the rest is the card's description, in words. */
export const Names: Story = {
  parameters: { layout: "padded" },
  render: () => <CardFrame label="Todo" tasks={[task(0), task(1)]} />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const first = view.getByRole("row", {
      name: "NWH-131 Reconcile Q3 timesheets against the Northwind statement of work",
    });
    await expect(first).toHaveAccessibleDescription(
      "Todo. Assigned to Ada Lovelace. Priority: High. Due 11 Dec, soon. 2 of 5 sub-tasks done. Estimate 6 h. Labels: Finance. Created 7 Dec",
    );
    await expect(
      view.getByRole("row", { name: /^HBR-042 / }),
    ).toHaveAccessibleDescription(
      /Blocked: waiting for the client's signature\. Priority: Urgent\. Due 5 Dec, overdue/,
    );
    await expect(view.queryAllByRole("checkbox")).toHaveLength(0);
    await expect(first).not.toHaveAttribute("aria-selected");
  },
};

/** A press and Enter open the card; a disabled card does neither and is passed over. */
export const OpensOnPressAndEnter: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Board aria-label="Open" onAction={onOpen}>
      <BoardColumn status="todo">
        <TaskCard task={task(0)} />
        <TaskCard task={task(1)} isDisabled />
        <TaskCard task={task(2)} />
      </BoardColumn>
    </Board>
  ),
  play: async ({ canvasElement }) => {
    onOpen.mockClear();
    const view = within(canvasElement);
    const [first, disabled, third] = view.getAllByRole("row") as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    await userEvent.click(first);
    await expect(onOpen).toHaveBeenLastCalledWith("t1");
    await userEvent.click(disabled);
    await expect(onOpen).toHaveBeenCalledTimes(1);
    first.focus();
    await userEvent.keyboard("{ArrowDown}");
    await focused(third);
    await userEvent.keyboard("{Enter}");
    await expect(onOpen).toHaveBeenLastCalledWith("t3");
  },
};

/** A long title takes two lines and no more, and chips stay inside the card. */
export const LongContent: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom reports every box as 0 wide and high, so clamping and wrapping cannot be measured.",
  },
  render: () => (
    <CardFrame
      label="Todo"
      tasks={[
        {
          id: "long",
          taskKey: "NWH-152",
          title:
            "Agree the revised milestone dates, the review slots and the acceptance criteria for the data migration deliverable with the client and the delivery lead",
          status: "todo",
          assignee: { name: "Ada Lovelace" },
          labels: [
            {
              name: "Waiting on the client's procurement team to countersign",
              color: "7",
            },
            { name: "Data", color: "2" },
          ],
          blockedReason: "the statement of work has not been countersigned",
          createdOn: day("2026-12-03"),
        },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole("row");
    const title = row.querySelector(".vps-board-card__title") as HTMLElement;
    const line = Number.parseFloat(getComputedStyle(title).lineHeight);
    await expect(title.clientHeight).toBeCloseTo(line * 2, 0);
    await expect(title.scrollHeight).toBeGreaterThan(title.clientHeight);
    await expect(row.getAttribute("aria-label")).toContain(
      "with the client and the delivery lead",
    );
    const box = row.getBoundingClientRect();
    for (const chip of row.querySelectorAll(".vps-board-card__chips > *")) {
      const { left, right } = chip.getBoundingClientRect();
      await expect(left).toBeGreaterThanOrEqual(box.left);
      await expect(right).toBeLessThanOrEqual(box.right);
    }
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  },
};
