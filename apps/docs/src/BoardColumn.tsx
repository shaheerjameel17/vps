// Components / Board column (PLT-77; finding PLT-36). The usage page and the fictional board
// the stories share.
import {
  Board,
  BoardColumn,
  MenuItem,
  size,
  taskStatusLabels,
  type BoardCardTitle,
  type BoardColumnSizing,
  type BoardProps,
  type Key,
  type TaskStatus,
} from "@vps/ui";
import { useState } from "react";
import { boardTasks, TaskCard, tasksOf, type BoardTask } from "./BoardCard";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";

export const columnStatuses: readonly TaskStatus[] = [
  "todo",
  "in_progress",
  "in_review",
  "done",
];

const noop = () => undefined;

export const columnMenu = (
  <>
    <MenuItem id="hide">Hide column</MenuItem>
    <MenuItem id="collapse">Collapse column</MenuItem>
  </>
);

export interface DocsBoardProps {
  onAction?: (id: Key) => void;
  onAdd?: (status: TaskStatus) => void;
  onMenuAction?: (id: Key) => void;
  statuses?: readonly TaskStatus[];
  tasks?: readonly BoardTask[];
  /** The card that starts as the current one. */
  defaultCurrent?: Key;
  "aria-label"?: string;
  columnSizing?: BoardColumnSizing;
  cardTitle?: BoardCardTitle;
}

/** The fictional board: In review is empty. Opening a card makes it current. */
export function DocsBoard({
  onAction,
  onAdd = () => undefined,
  onMenuAction,
  statuses = columnStatuses,
  tasks = boardTasks,
  defaultCurrent,
  "aria-label": label = "Delivery tasks",
  columnSizing,
  cardTitle,
}: DocsBoardProps) {
  const [current, setCurrent] = useState<Key | undefined>(defaultCurrent);
  return (
    <Board
      aria-label={label}
      columnSizing={columnSizing}
      cardTitle={cardTitle}
      onAction={(id) => {
        setCurrent(id);
        onAction?.(id);
      }}
    >
      {statuses.map((status) => (
        <BoardColumn
          key={status}
          status={status}
          onAdd={() => onAdd(status)}
          menu={columnMenu}
          onMenuAction={onMenuAction}
        >
          {tasksOf(status, tasks).map((task) => (
            <TaskCard key={task.id} task={task} isCurrent={current === task.id} />
          ))}
        </BoardColumn>
      ))}
    </Board>
  );
}

const fiveStatuses = [...columnStatuses, "cancelled"] as const;

/** The tasks after a move: the card takes its place among the cards of its new column. */
export function moveTask(
  tasks: readonly BoardTask[],
  key: Key,
  status: TaskStatus,
  index: number,
): readonly BoardTask[] {
  const task = tasks.find(({ id }) => id === key);
  if (!task) return tasks;
  const column = tasksOf(status, tasks).filter(({ id }) => id !== key);
  column.splice(index, 0, { ...task, status });
  return [
    ...tasks.filter((other) => other.id !== key && other.status !== status),
    ...column,
  ];
}

/** A board whose cards move. Done is not offered to a blocked task. */
export function MovableBoard({
  onMove,
  "aria-label": label = "Movable tasks",
}: {
  /** Hears each move first. Returning `false` refuses it. */
  onMove?: NonNullable<BoardProps["onMove"]>;
  "aria-label"?: string;
}) {
  const [tasks, setTasks] = useState(boardTasks);
  return (
    <Board
      aria-label={label}
      canMove={(key, column) =>
        column !== "done" || !tasks.find(({ id }) => id === key)?.blockedReason
      }
      onMove={async (key, column, index) => {
        if ((await onMove?.(key, column, index)) === false) return false;
        setTasks((all) => moveTask(all, key, column as TaskStatus, index));
        return true;
      }}
    >
      {columnStatuses.map((status) => (
        <BoardColumn key={status} status={status} onAdd={noop}>
          {tasksOf(status, tasks).map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </BoardColumn>
      ))}
    </Board>
  );
}

/** Five columns that share a board of 1200 px, with whole titles (PLT-153). */
export function FluidBoard() {
  return (
    <div style={{ inlineSize: "calc(var(--space-8) * 150)" }}>
      <DocsBoard
        aria-label="Fluid board"
        columnSizing="fluid"
        cardTitle="full"
        statuses={fiveStatuses}
      />
    </div>
  );
}

const columnVariants = ["with cards", "empty", "no actions"] as const;
const columnStates = ["default", "hover", "pressed", "focus-visible"] as const;

function cell(variant: string, state: MatrixState) {
  const status: TaskStatus = variant === "empty" ? "in_review" : "todo";
  const name = `${taskStatusLabels[status]}, ${variant}, ${state}`;
  const actions = variant !== "no actions";
  return (
    <div style={{ inlineSize: size.column.board, maxInlineSize: "100%" }}>
      <Board aria-label={`Column ${name}`}>
        <BoardColumn
          status={status}
          name={name}
          onAdd={actions ? noop : undefined}
          menu={actions ? columnMenu : undefined}
        >
          {variant === "empty"
            ? null
            : tasksOf("todo")
                .slice(0, 1)
                .map((task) => <TaskCard key={task.id} task={task} />)}
        </BoardColumn>
      </Board>
    </div>
  );
}

export function BoardColumnStateMatrix() {
  return (
    <StateMatrix
      label="Board column states"
      rows={columnVariants}
      rowHeading="Column"
      states={columnStates}
      // The empty column's ghost "+" is the only part of a column with states of its own.
      target=".vps-board-column__ghost"
      render={cell}
    />
  );
}

export function BoardColumnPage() {
  return (
    <UsagePage
      title="Board column"
      summary="One status on a board: a header with the status glyph, name, count, a menu and an add button, over a rounded body that holds the cards."
      links="Linear ENG-006 §6, §8, §14.2, §16 items 1 and 9 · PLT-36 · ADR-013 · PLT-77 · PLT-153"
      purposeNote="Use a board for work that moves through statuses. Columns sit side by side and the board scrolls sideways when they do not fit. With onMove, cards can be dragged between columns and within one."
      purpose={<DocsBoard defaultCurrent="t4" />}
      anatomy={[
        [
          "Header",
          "The status glyph, the name, a muted count of its cards, then the menu button and the add button. Either button is left out when the column has no menu or no way to add.",
        ],
        ["Body", "A bg.subtle area at the card radius. It holds the cards, 8 px apart."],
        [
          "Empty column",
          'A ghost "+" card: an outline with a plus. It adds a task to this column. A column with no way to add is just an empty body.',
        ],
        [
          "Width",
          "Fixed, unless set: size.column.board, and the board scrolls sideways. With columnSizing fluid on the Board, the columns share its width in equal parts, down to three quarters of size.column.board, and only then does it scroll.",
        ],
      ]}
      variantsNote="A column with cards, an empty column and a column with no actions. Below, a board whose cards move: a blocked task cannot go to Done."
      variants={
        <>
          <SpecimenRow label="columns">
            {columnVariants.map((variant) => (
              <div key={variant}>{cell(variant, "default")}</div>
            ))}
          </SpecimenRow>
          <MovableBoard />
        </>
      }
      statesNote="The header buttons are Icon buttons and have their states. The column's own interactive part is the empty column's ghost +: default, hover, pressed and focus-visible."
      states={<BoardColumnStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves through each column's menu and add buttons. The cards of the whole board are one tab stop: Tab enters at the card used last and leaves the cards in one press.",
        ],
        ["Arrow Up or K, and Arrow Down or J", "Move between the cards of a column."],
        [
          "Arrow Left and Arrow Right",
          "Move to the card nearest in height in the previous or next column that has one. Empty columns are passed over. Mirrored in right-to-left.",
        ],
        ["Home and End", "Move to the first and last card of the column."],
        ["Enter", "Opens the card."],
        ["Enter or Space on a header button", "Opens the menu, or adds a task."],
        [
          "Alt+Enter (Option+Enter on a Mac)",
          "With onMove: picks the card up. Then Tab goes to the next column, Arrow Up and Arrow Down choose the place, Enter drops the card and Escape cancels.",
        ],
      ]}
      accessibility={[
        'The board is a group with a name; each column is a group named by its name and count: "Todo, 3 tasks".',
        "Each column's cards are a grid named for the column; each card is a row.",
        "The header buttons are real buttons with names that say which column they belong to.",
        "The cards are one tab stop for the whole board, so a long board is passed in one press.",
        "Touch screens get a 44 px ghost card.",
        "A card that can move says how in its description, and has a button to move it that only a screen reader finds. Each place is announced as the card reaches it, and the result after it: 'NWH-131 … moved to In review, 1 of 1', or that it was not moved.",
        "After a move, focus is on the card in its new place. After a refused or cancelled move it is on the card where it was.",
      ]}
      doItems={[
        "Name the board for what is on it.",
        "Keep columns in the order work moves.",
        "Use fluid columns with cardTitle full when all the statuses should fit beside the sidebar.",
        "Leave an empty column in place so the flow stays readable.",
        "Keep the status in the card's menu or its S key when cards can be dragged, and offer Undo in a toast after a move.",
        "Say why in a toast when onMove refuses a move, or leave the column out with canMove.",
        "Compose freely: Fragments, conditions and your own components around columns and cards all work.",
        "Give items and a function to Board or BoardColumn when the columns or cards come from data. Pass dependencies for what the card function reads besides the item.",
      ]}
      dontItems={[
        "Put more than the menu and add buttons in the header.",
        "Scroll a column on its own; the page or board scrolls.",
      ]}
      stylesheets={[stylesheetOf("Board")]}
    />
  );
}
