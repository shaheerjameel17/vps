import type { Meta, StoryObj } from "@storybook/react-vite";
import { Board, BoardCard, BoardColumn, Button, taskStatuses } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { boardTasks, TaskCard, tasksOf } from "./BoardCard";
import {
  BoardColumnPage,
  columnMenu,
  DocsBoard,
  FluidBoard,
  MovableBoard,
} from "./BoardColumn";

const meta = {
  title: "Components/Board column",
  component: BoardColumn,
  args: { status: "todo", name: "Todo", onAdd: fn(), onMenuAction: fn() },
  argTypes: {
    status: { control: "select", options: taskStatuses },
    name: { control: "text" },
    id: { control: false },
    onAdd: { control: false },
    onMenuAction: { control: false },
    menu: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof BoardColumn>;

export default meta;
type Story = StoryObj<typeof meta>;

const onOpen = fn();
const onAdd = fn();
const onMenu = fn();

const focused = (element: Element) => waitFor(() => expect(element).toHaveFocus());

/** The cards or grids that Tab would reach, over the whole board. */
const tabStops = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[role="row"], [role="grid"]')].filter(
    (element) => element.tabIndex === 0 && element.closest("[hidden]") === null,
  );

const card = (root: HTMLElement, name: RegExp) => within(root).getByRole("row", { name });
const column = (root: HTMLElement, name: RegExp) =>
  within(root).getByRole("group", { name });

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <BoardColumnPage />,
};

/** Change the status and name; the cards follow the status. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: ({ status, name, onAdd: add, onMenuAction }) => (
    <Board aria-label="Playground">
      <BoardColumn
        status={status}
        name={name}
        onAdd={add}
        onMenuAction={onMenuAction}
        menu={columnMenu}
      >
        {tasksOf(status).map((task) => (
          <TaskCard key={task.id} task={task} />
        ))}
      </BoardColumn>
    </Board>
  ),
};

/** Each column is a named group; the header holds the menu and the add button. */
export const Structure: Story = {
  parameters: { layout: "padded" },
  render: () => <DocsBoard onAdd={onAdd} onMenuAction={onMenu} />,
  play: async ({ canvasElement }) => {
    onAdd.mockClear();
    onMenu.mockClear();
    const view = within(canvasElement);
    await expect(view.getByRole("group", { name: "Delivery tasks" })).toBeVisible();
    await expect(column(canvasElement, /^Todo, 3 tasks$/)).toBeVisible();
    await expect(column(canvasElement, /^In progress, 2 tasks$/)).toBeVisible();
    await expect(column(canvasElement, /^In review, 0 tasks$/)).toBeVisible();
    await expect(column(canvasElement, /^Done, 1 task$/)).toBeVisible();

    // An empty column has no grid, and a ghost "+" that adds to it.
    const empty = column(canvasElement, /^In review/);
    await expect(within(empty).queryByRole("grid")).toBeNull();
    await userEvent.click(
      within(empty).getByRole("button", { name: "Add the first task to In review" }),
    );
    await expect(onAdd).toHaveBeenLastCalledWith("in_review");

    const todo = column(canvasElement, /^Todo/);
    await userEvent.click(within(todo).getByRole("button", { name: "Add task to Todo" }));
    await expect(onAdd).toHaveBeenLastCalledWith("todo");

    // The "…" menu is the Menu component, in a popover.
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      within(todo).getByRole("button", { name: "Todo column options" }),
    );
    await userEvent.click(await body.findByRole("menuitem", { name: "Hide column" }));
    await expect(onMenu.mock.calls[0]?.[0]).toBe("hide");
    await waitFor(() => expect(body.queryByRole("menu")).toBeNull());
  },
};

/** Up and Down in a column, Left and Right across columns, Home and End, Enter. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  render: () => <DocsBoard onAction={onOpen} />,
  play: async ({ canvasElement }) => {
    onOpen.mockClear();
    const first = card(canvasElement, /^NWH-131 /);
    const second = card(canvasElement, /^HBR-042 /);
    const third = card(canvasElement, /^OPS-301 /);
    first.focus();
    await focused(first);
    await userEvent.keyboard("{ArrowDown}");
    await focused(second);
    await userEvent.keyboard("{End}");
    await focused(third);
    await userEvent.keyboard("{Home}");
    await focused(first);

    // Right goes to the next column; In review is empty, so it is passed over.
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.activeElement?.closest("[data-board-column]"),
      ).toHaveAttribute("data-board-column", "in_progress"),
    );
    await userEvent.keyboard("{ArrowRight}");
    await focused(card(canvasElement, /^NWH-140 /));
    // At the last column, Right stays.
    await userEvent.keyboard("{ArrowRight}");
    await focused(card(canvasElement, /^NWH-140 /));
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.activeElement?.closest("[data-board-column]"),
      ).toHaveAttribute("data-board-column", "in_progress"),
    );

    await userEvent.keyboard("{Home}{Enter}");
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith("t4"));
    await waitFor(() =>
      expect(card(canvasElement, /^PLN-217 /)).toHaveAttribute("aria-current", "true"),
    );
  },
};

const onMove = fn();

/** The names of a column's cards, from top to bottom. */
const cardsIn = (root: HTMLElement, name: RegExp) =>
  within(column(root, name))
    .queryAllByRole("row")
    .map((row) => row.getAttribute("aria-label")?.split(" ")[0]);

const announced = (root: HTMLElement, text: RegExp) =>
  waitFor(() =>
    expect(root.ownerDocument.querySelector(".vps-announcer")).toHaveTextContent(text),
  );

/** Alt+Enter picks a card up, Tab and the arrows choose the place, Enter drops it. */
export const MoveByKeyboard: Story = {
  parameters: { layout: "padded" },
  render: () => <MovableBoard onMove={onMove} />,
  play: async ({ canvasElement }) => {
    onMove.mockReset();
    const document = canvasElement.ownerDocument;
    const place = (label: RegExp) =>
      waitFor(() => expect(document.activeElement).toHaveAccessibleName(label));

    // Down in its own column: after the second card.
    const first = card(canvasElement, /^NWH-131 /);
    await expect(first).toHaveAccessibleDescription(/Enter to move$/);
    first.focus();
    await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
    await place(/^Insert between NWH-131 .* and HBR-042 /);
    await userEvent.keyboard("{ArrowDown}");
    await place(/^Insert between HBR-042 .* and OPS-301 /);
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(onMove).toHaveBeenLastCalledWith("t1", "todo", 1));
    await waitFor(() =>
      expect(cardsIn(canvasElement, /^Todo/)).toEqual(["HBR-042", "NWH-131", "OPS-301"]),
    );
    await focused(card(canvasElement, /^NWH-131 /));
    await announced(canvasElement, /^NWH-131 .* moved to Todo, 2 of 3$/);

    // To the empty column: Tab goes past In progress.
    await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
    await place(/^Insert between NWH-131 /);
    await userEvent.keyboard("{Tab}");
    await place(/PLN-217/);
    await userEvent.keyboard("{Tab}");
    await place(/In review tasks/);
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(onMove).toHaveBeenLastCalledWith("t1", "in_review", 0));
    await waitFor(() =>
      expect(cardsIn(canvasElement, /^In review, 1 task$/)).toEqual(["NWH-131"]),
    );
    await focused(card(canvasElement, /^NWH-131 /));
    await announced(canvasElement, /^NWH-131 .* moved to In review, 1 of 1$/);

    // Escape puts it back, with focus on the card, and nothing is reported.
    const calls = onMove.mock.calls.length;
    await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
    await waitFor(() => expect(document.activeElement).not.toHaveAttribute("data-key"));
    await userEvent.keyboard("{Escape}");
    await focused(card(canvasElement, /^NWH-131 /));
    await expect(onMove).toHaveBeenCalledTimes(calls);
  },
};

/** The app refuses: the card and the focus stay, and a screen reader hears it. */
export const RefusedMove: Story = {
  parameters: { layout: "padded" },
  render: () => <MovableBoard onMove={() => Promise.resolve(false)} />,
  play: async ({ canvasElement }) => {
    const before = cardsIn(canvasElement, /^Todo/);
    card(canvasElement, /^NWH-131 /).focus();
    await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
    await waitFor(() =>
      expect(canvasElement.ownerDocument.activeElement).toHaveAccessibleName(/^Insert/),
    );
    await userEvent.keyboard("{Tab}{Enter}");
    await announced(canvasElement, /^NWH-131 .* was not moved$/);
    await expect(cardsIn(canvasElement, /^Todo/)).toEqual(before);
    await focused(card(canvasElement, /^NWH-131 /));
  },
};

/** Drags one element to the top of another, with the events of a browser's own drag. */
async function drag(from: Element, to: Element) {
  const { left, top, width, height } = from.getBoundingClientRect();
  const data = new DataTransfer();
  // Read-only in a transfer that no real mouse started. browser-tests/board-move.run.tsx has
  // the real one.
  for (const effect of ["effectAllowed", "dropEffect"]) {
    Object.defineProperty(data, effect, { value: "move", writable: true });
  }
  const fire = (target: Element, type: string, clientX: number, clientY: number) =>
    target.dispatchEvent(
      new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer: data,
        clientX,
        clientY,
      }),
    );
  fire(from, "dragstart", left + width / 3, top + height / 3);
  // The columns stretch once a card moves, so the end is measured after that.
  await waitFor(() => expect(from.closest(".vps-board")).toHaveAttribute("data-moving"));
  const end = to.getBoundingClientRect();
  const x = end.left + end.width / 2;
  const y = end.top + 4;
  const target = () => to.ownerDocument.elementFromPoint(x, y) ?? to;
  fire(target(), "dragenter", x, y);
  fire(target(), "dragover", x, y);
  return {
    drop: () => {
      const place = target();
      fire(place, "drop", x, y);
      fire(from, "dragend", x, y);
    },
    leave: () => fire(from, "dragend", 0, 0),
  };
}

/** A pointer drags a card between two others, and over a column that does not take it. */
export const MoveByPointer: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom: "Needs layout: a pointer finds its place by the cards' positions.",
  },
  render: () => <MovableBoard onMove={onMove} />,
  play: async ({ canvasElement }) => {
    onMove.mockReset();
    const target = card(canvasElement, /^FIN-088 /);
    const height = column(canvasElement, /^In progress/).offsetHeight;
    const first = await drag(card(canvasElement, /^NWH-131 /), target);
    const line = await waitFor(() => {
      const found = canvasElement.querySelector(".vps-board-column__drop");
      if (!found) throw new Error("no line");
      return found.getBoundingClientRect();
    });
    // The line is in the gap over the card, and the cards have not moved.
    await expect(line.top).toBeLessThan(target.getBoundingClientRect().top);
    await expect(line.width).toBe(target.offsetWidth);
    await expect(
      column(canvasElement, /^In progress/).offsetHeight,
    ).toBeGreaterThanOrEqual(height);
    first.drop();
    await waitFor(() => expect(onMove).toHaveBeenLastCalledWith("t1", "in_progress", 1));
    await waitFor(() =>
      expect(cardsIn(canvasElement, /^In progress, 3/)).toEqual([
        "PLN-217",
        "NWH-131",
        "FIN-088",
      ]),
    );
    await announced(canvasElement, /^NWH-131 .* moved to In progress, 2 of 3$/);

    // A blocked task is not taken by Done.
    const calls = onMove.mock.calls.length;
    const blocked = await drag(
      card(canvasElement, /^HBR-042 /),
      card(canvasElement, /^NWH-140 /),
    );
    await expect(canvasElement.querySelector(".vps-board-column__drop")).toBeNull();
    blocked.leave();
    await waitFor(() =>
      expect(card(canvasElement, /^HBR-042 /)).not.toHaveAttribute("data-dragging"),
    );
    await expect(onMove).toHaveBeenCalledTimes(calls);
  },
};

/** Five fluid columns in 1200 px with full titles; the browser test measures them. */
export const FluidColumnsFullTitles: Story = {
  parameters: { layout: "padded" },
  render: () => <FluidBoard />,
  play: async ({ canvasElement }) => {
    const board = within(canvasElement).getByRole("group", { name: "Fluid board" });
    await expect(board).toHaveAttribute("data-column-sizing", "fluid");
    await expect(board).toHaveAttribute("data-card-title", "full");
    await expect(board.querySelectorAll(".vps-board-column")).toHaveLength(5);
  },
};

/** The cards of the whole board are one tab stop; the header buttons are ordinary stops. */
export const OneTabStop: Story = {
  parameters: { layout: "padded" },
  render: () => <DocsBoard />,
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    /** What Tab would reach, over the whole board. */
    const stops = () =>
      [
        ...canvasElement.querySelectorAll<HTMLElement>('[role="row"], [role="grid"]'),
      ].filter((element) => element.tabIndex === 0);
    // Before focus arrives, only the first column's grid is a stop.
    await expect(stops()).toHaveLength(1);
    await expect(stops()[0]).toHaveAccessibleName("Todo tasks");

    // Tabbing through everything passes the cards once.
    const reached: string[] = [];
    for (let press = 0; press < 20; press += 1) {
      await userEvent.tab();
      const active = document.activeElement;
      if (!active || !canvasElement.contains(active)) break;
      reached.push(active.getAttribute("role") ?? active.tagName.toLowerCase());
    }
    await expect(reached.filter((role) => role === "row")).toHaveLength(1);

    // After moving to another column, that card is the one stop.
    const target = card(canvasElement, /^NWH-140 /);
    target.focus();
    await focused(target);
    await waitFor(() => expect(stops()).toEqual([target]));

    // Tab leaves the cards for the next button; Shift+Tab goes back to this column's header.
    await userEvent.tab({ shift: true });
    await expect(document.activeElement).toHaveAccessibleName("Add task to Done");
    await userEvent.tab();
    await focused(target);
    await userEvent.tab();
    await expect(
      document.activeElement === null || !canvasElement.contains(document.activeElement),
    ).toBe(true);
  },
};

/** Columns inside Fragments are columns like any other: one tab stop, and counts of cards. */
export const FragmentColumns: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Board aria-label="Fragments">
      <>
        <BoardColumn status="todo">
          <>
            {tasksOf("todo").map((task) => (
              <TaskCard key={task.id} task={task} />
            ))}
          </>
        </BoardColumn>
        <BoardColumn status="in_progress">
          {tasksOf("in_progress").map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </BoardColumn>
      </>
    </Board>
  ),
  play: async ({ canvasElement }) => {
    await expect(column(canvasElement, /^Todo, 3 tasks$/)).toBeVisible();
    await expect(column(canvasElement, /^In progress, 2 tasks$/)).toBeVisible();
    await waitFor(() => expect(tabStops(canvasElement)).toHaveLength(1));
    await expect(tabStops(canvasElement)[0]).toHaveAccessibleName("Todo tasks");

    await userEvent.tab();
    await focused(card(canvasElement, /^NWH-131 /));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.activeElement?.closest("[data-board-column]"),
      ).toHaveAttribute("data-board-column", "in_progress"),
    );
  },
};

function ConditionalBoard() {
  const [hasTodo, setHasTodo] = useState(false);
  const [hasCards, setHasCards] = useState(true);
  return (
    <>
      <Button variant="secondary" onPress={() => setHasTodo((shown) => !shown)}>
        Toggle the Todo column
      </Button>
      <Button variant="secondary" onPress={() => setHasCards((shown) => !shown)}>
        Toggle the In progress cards
      </Button>
      <Board aria-label="Conditional">
        {hasTodo ? (
          <BoardColumn status="todo">
            {tasksOf("todo").map((task) => (
              <TaskCard key={task.id} task={task} />
            ))}
          </BoardColumn>
        ) : null}
        <BoardColumn status="in_progress" onAdd={onAdd}>
          {hasCards &&
            tasksOf("in_progress").map((task) => <TaskCard key={task.id} task={task} />)}
        </BoardColumn>
        <BoardColumn status="done">
          {tasksOf("done").map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </BoardColumn>
      </Board>
    </>
  );
}

/** Columns and cards that come and go: the tab stop and the counts follow what is there. */
export const ConditionalColumnsAndCards: Story = {
  name: "Conditional columns and cards",
  parameters: { layout: "padded" },
  render: () => <ConditionalBoard />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const stopIs = (name: string) =>
      waitFor(() => {
        expect(tabStops(canvasElement)).toHaveLength(1);
        expect(tabStops(canvasElement)[0]).toHaveAccessibleName(name);
      });
    await stopIs("In progress tasks");

    // A column added later, in front, takes the tab stop: it is first on the page.
    const todo = view.getByRole("button", { name: "Toggle the Todo column" });
    await userEvent.click(todo);
    await waitFor(() => expect(column(canvasElement, /^Todo, 3 tasks$/)).toBeVisible());
    await stopIs("Todo tasks");
    await userEvent.click(todo);
    await stopIs("In progress tasks");

    // With its cards gone, the column counts none and shows its ghost "+".
    const cards = view.getByRole("button", { name: "Toggle the In progress cards" });
    await userEvent.click(cards);
    await waitFor(() =>
      expect(column(canvasElement, /^In progress, 0 tasks$/)).toBeVisible(),
    );
    await expect(
      view.getByRole("button", { name: "Add the first task to In progress" }),
    ).toBeVisible();
    await stopIs("Done tasks");
    await userEvent.click(cards);
    await waitFor(() =>
      expect(column(canvasElement, /^In progress, 2 tasks$/)).toBeVisible(),
    );
    await stopIs("In progress tasks");
  },
};

/** A component of your own around a card, which decides by itself that it is disabled. */
function LockedCard() {
  return (
    <BoardCard
      id="locked"
      taskKey="OPS-1"
      title="Waiting for the client"
      status="todo"
      isDisabled
    />
  );
}

/** A component of your own around a column. */
function InProgressColumn() {
  return (
    <BoardColumn status="in_progress">
      {tasksOf("in_progress").map((task) => (
        <TaskCard key={task.id} task={task} />
      ))}
    </BoardColumn>
  );
}

/** The board hears from the card itself, so a wrapper hides nothing from it. */
export const WrappedCards: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Board aria-label="Wrapped">
      <BoardColumn status="todo">
        <LockedCard />
      </BoardColumn>
      <InProgressColumn />
    </Board>
  ),
  play: async ({ canvasElement }) => {
    await expect(column(canvasElement, /^Todo, 1 task$/)).toBeVisible();
    await expect(column(canvasElement, /^In progress, 2 tasks$/)).toBeVisible();
    // The only card of Todo cannot take focus, so the stop is in the next column.
    await waitFor(() => {
      expect(tabStops(canvasElement)).toHaveLength(1);
      expect(tabStops(canvasElement)[0]).toHaveAccessibleName("In progress tasks");
    });
    await userEvent.tab();
    await focused(card(canvasElement, /^PLN-217 /));
  },
};

const itemColumns = [{ id: "todo" }, { id: "in_progress" }] as const;

function ItemsBoard() {
  const [current, setCurrent] = useState<string>();
  return (
    <Board aria-label="From items" items={itemColumns} onAction={setCurrent}>
      {({ id }) => (
        <BoardColumn status={id} items={tasksOf(id)} dependencies={[current]}>
          {(task) => <TaskCard task={task} isCurrent={current === task.id} />}
        </BoardColumn>
      )}
    </Board>
  );
}

/** Columns and cards from data, as List and Table take it. */
export const FromItems: Story = {
  parameters: { layout: "padded" },
  render: () => <ItemsBoard />,
  play: async ({ canvasElement }) => {
    await expect(column(canvasElement, /^Todo, 3 tasks$/)).toBeVisible();
    await expect(column(canvasElement, /^In progress, 2 tasks$/)).toBeVisible();
    await waitFor(() => expect(tabStops(canvasElement)).toHaveLength(1));
    await userEvent.tab();
    await focused(card(canvasElement, /^NWH-131 /));
    // What the function reads besides the item redraws the card.
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(card(canvasElement, /^NWH-131 /)).toHaveAttribute("aria-current", "true"),
    );
  },
};

/** Left and Right pick the card nearest in height, which needs layout. */
export const NearestCard: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom reports every card at height 0, so the nearest card cannot be told apart.",
  },
  render: () => <DocsBoard />,
  play: async ({ canvasElement }) => {
    const rowsOf = (status: string) => [
      ...canvasElement.querySelectorAll<HTMLElement>(
        `[data-board-column="${status}"] [role="row"]`,
      ),
    ];
    const middle = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      return box.top + box.height / 2;
    };
    const nearest = (from: HTMLElement, rows: HTMLElement[]) =>
      rows.reduce((best, row) =>
        Math.abs(middle(row) - middle(from)) < Math.abs(middle(best) - middle(from))
          ? row
          : best,
      );
    const todo = rowsOf("todo");
    await expect(todo).toHaveLength(3);
    const top = todo[0] as HTMLElement;
    const bottom = todo[2] as HTMLElement;
    await expect(middle(bottom)).toBeGreaterThan(middle(top));
    // The last card of Todo goes to the lower card of In progress, not its first.
    const progress = rowsOf("in_progress");
    bottom.focus();
    await userEvent.keyboard("{ArrowRight}");
    const expected = nearest(bottom, progress);
    await expect(expected).toBe(progress[1]);
    await focused(expected);
    // And back again to the card of Todo nearest to it.
    await userEvent.keyboard("{ArrowLeft}");
    await focused(nearest(expected, todo));
  },
};

/** An empty column has no grid, only its ghost "+". */
export const EmptyColumn: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <DocsBoard
      statuses={["in_review", "backlog"]}
      tasks={boardTasks}
      aria-label="Empty"
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryAllByRole("grid")).toHaveLength(0);
    await expect(
      within(canvasElement).getAllByRole("button", { name: /^Add the first task to/ }),
    ).toHaveLength(2);
  },
};
