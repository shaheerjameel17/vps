// Components / Board card (PLT-77; finding PLT-36). The usage page, the state matrix and the
// fictional tasks the board stories share.
import { day } from "./day";
import {
  Board,
  BoardCard,
  BoardColumn,
  size,
  type BoardCardProps,
  type TaskStatus,
} from "@vps/ui";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";

export type BoardTask = Omit<BoardCardProps, "today" | "isCurrent" | "onAction"> & {
  id: string;
};

/** Fictional tasks for a fictional professional-services firm. */
export const boardTasks: readonly BoardTask[] = [
  {
    id: "t1",
    taskKey: "NWH-131",
    title: "Reconcile Q3 timesheets against the Northwind statement of work",
    status: "todo",
    assignee: { name: "Ada Lovelace" },
    priority: "high",
    dueDate: day("2026-12-11"),
    subtasks: { done: 2, total: 5 },
    estimateMinutes: 360,
    labels: [{ name: "Finance", color: "1" }],
    createdOn: day("2026-12-07"),
  },
  {
    id: "t2",
    taskKey: "HBR-042",
    title: "Draft the change order for the Harbour audit scope extension",
    status: "todo",
    assignee: { name: "Grace Hopper" },
    priority: "urgent",
    dueDate: day("2026-12-05"),
    blockedReason: "waiting for the client's signature",
    createdOn: day("2026-12-01"),
  },
  {
    id: "t3",
    taskKey: "OPS-301",
    title: "Collect expense receipts from the Lisbon workshop",
    status: "todo",
    priority: "low",
    createdOn: day("2026-12-08"),
  },
  {
    id: "t4",
    taskKey: "PLN-217",
    title: "Review the staffing plan for the January kick-off",
    status: "in_progress",
    assignee: { name: "Priya Raman" },
    priority: "medium",
    estimateMinutes: 90,
    labels: [
      { name: "Staffing", color: "5" },
      { name: "Client facing", color: "3" },
    ],
    createdOn: day("2026-12-02"),
  },
  {
    id: "t5",
    taskKey: "FIN-088",
    title: "Update the rate card assumptions for fixed-fee projects",
    status: "in_progress",
    assignee: { name: "Alan Turing" },
    dueDate: day("2026-12-24"),
    subtasks: { done: 0, total: 3 },
    createdOn: day("2026-11-28"),
  },
  {
    id: "t6",
    taskKey: "NWH-140",
    title: "Confirm a client review slot for the data migration deliverable",
    status: "done",
    assignee: { name: "Marie Curie" },
    priority: "none",
    dueDate: day("2026-12-04"),
    subtasks: { done: 4, total: 4 },
    createdOn: day("2026-11-20"),
  },
];

export const tasksOf = (status: TaskStatus, tasks: readonly BoardTask[] = boardTasks) =>
  tasks.filter((task) => task.status === status);

export function TaskCard({
  task,
  isCurrent,
  isDisabled,
}: {
  task: BoardTask;
  isCurrent?: boolean;
  isDisabled?: boolean;
}) {
  const { id, ...rest } = task;
  return (
    <BoardCard
      key={id}
      id={id}
      {...rest}
      isCurrent={isCurrent}
      isDisabled={isDisabled ?? task.isDisabled}
    />
  );
}

/** One column of cards, outside a full board, as wide as a column. */
export function CardFrame({
  label,
  tasks,
  isCurrent,
  isDisabled,
}: {
  label: string;
  tasks: readonly BoardTask[];
  isCurrent?: boolean;
  isDisabled?: boolean;
}) {
  return (
    <div style={{ inlineSize: size.column.board, maxInlineSize: "100%" }}>
      <Board aria-label={label}>
        <BoardColumn status={tasks[0]?.status ?? "todo"} name={label}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              isCurrent={isCurrent}
              isDisabled={isDisabled}
            />
          ))}
        </BoardColumn>
      </Board>
    </div>
  );
}

const longTitle: BoardTask = {
  id: "long",
  taskKey: "NWH-152",
  title:
    "Agree the revised milestone dates, the review slots and the acceptance criteria for the data migration deliverable with the client and the delivery lead",
  status: "todo",
  assignee: { name: "Ada Lovelace" },
  labels: [
    { name: "Waiting on the client's procurement team", color: "7" },
    { name: "Data", color: "2" },
    { name: "Q1", color: "9" },
  ],
  blockedReason: "the statement of work has not been countersigned",
  createdOn: day("2026-12-03"),
};

const cardVariants = [
  "all details",
  "key and title",
  "done",
  "blocked",
  "long title",
] as const;

function variantTask(variant: string): BoardTask {
  const [full, blocked] = [boardTasks[0], boardTasks[1]] as [BoardTask, BoardTask];
  if (variant === "key and title") {
    return { id: "bare", taskKey: "OPS-310", title: "Book a room", status: "backlog" };
  }
  if (variant === "done") return boardTasks[5] as BoardTask;
  if (variant === "blocked") return blocked;
  if (variant === "long title") return longTitle;
  return full;
}

const cardStates = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
  "current",
  "disabled",
] as const;

function cell(variant: string, state: MatrixState) {
  const current = (state as string) === "current";
  return (
    <CardFrame
      label={`${variant}, ${state}`}
      tasks={[variantTask(variant)]}
      isCurrent={current}
      isDisabled={state === "disabled"}
    />
  );
}

export function BoardCardStateMatrix() {
  return (
    <StateMatrix
      label="Board card states"
      rows={cardVariants}
      rowHeading="Card"
      states={cardStates as unknown as MatrixState[]}
      target='[role="row"]'
      render={cell}
    />
  );
}

export function BoardCardPage() {
  return (
    <UsagePage
      title="Board card"
      summary="One task on a board: its key and assignee, its status and title, a row of small outlined chips and the day it was created. A press or Enter opens it; it is never selected."
      links="Linear ENG-006 §6, §8, §14.2, §16 items 1, 5 and 9 · PLT-36 · ADR-013 · PLT-77"
      purposeNote="Use a board card for one task in a board column. Open Components / Board column for the whole board."
      purpose={<CardFrame label="Todo" tasks={[boardTasks[0] as BoardTask]} />}
      anatomy={[
        [
          "Key and assignee",
          "The task's key in muted text, and the assignee's 20 px avatar at the end. An unassigned task has no avatar.",
        ],
        [
          "Status and title",
          "The status glyph, on the first line, and the title in body-strong. Two lines, then an ellipsis; the whole title is in the title attribute and the card's name.",
        ],
        [
          "Chips",
          "Blocked reason, priority, due date, sub-tasks, estimate and labels: small outlined pills that wrap onto more lines. A long chip is cut with an ellipsis, never pushed outside the card.",
        ],
        [
          "Due date",
          "The Date chip, with its soon and overdue tones. A done or cancelled task's date is a plain chip: there is nothing left to be late for. A value that is not a day reads No date.",
        ],
        ["Created", "The day it was created, as muted text."],
        [
          "Description",
          "Everything above except the key and the title, in words, tied to the row with aria-describedby. It is not drawn.",
        ],
      ]}
      variantsNote="A card with every detail, one with only a key and a title, and one that is blocked."
      variants={
        <SpecimenRow label="cards">
          {["all details", "key and title", "blocked"].map((variant) => (
            <CardFrame key={variant} label={variant} tasks={[variantTask(variant)]} />
          ))}
        </SpecimenRow>
      }
      statesNote="Default, hover, pressed, focus-visible, current and disabled. Hover, pressed and focus-visible are held here for the picture. A card has no checked state: it is opened, not selected."
      states={<BoardCardStateMatrix />}
      keyboard={[
        ["Enter", "Opens the card."],
        [
          "Arrow Up or K, and Arrow Down or J",
          "Move to the previous and next card of the column.",
        ],
        [
          "Any other letter",
          "Is left for the app: a shortcut such as A or S can act on the focused card, which does not move.",
        ],
        [
          "Arrow Left and Arrow Right",
          "Move to the nearest card, by height, in the previous or next column that has one.",
        ],
        ["Home and End", "Move to the first and last card of the column."],
      ]}
      accessibility={[
        "A card is a row of its column's grid, named by its key and title.",
        "The status, assignee, priority, due date, sub-tasks, estimate, labels, blocked reason and created day are the row's description, in words.",
        "The current card is aria-current=true, with a stroke as well as a fill, so it is not colour alone.",
        "Priority and status are shapes and colour, and each is also named. Overdue and soon have their own glyphs.",
        "A disabled card takes no focus or press, and the arrow keys pass over it.",
      ]}
      doItems={[
        "Pass the key and the title as separate values.",
        "Give the estimate in whole minutes: the card writes it as 2 h 30 m. Make each date with parseBusinessDate.",
        "Pass `today` in tests and docs so tones do not change.",
        "Leave out what a task does not have; the card shrinks to fit.",
      ]}
      dontItems={[
        "Add a checkbox: opening is the card's job.",
        "Put a button inside the card; a card is one action.",
        "Use the accent for the current card; it is neutral.",
        "Write the title into the key, or the key into the title.",
      ]}
      stylesheets={[stylesheetOf("Board")]}
    />
  );
}
