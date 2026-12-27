// Components / List row (PLT-69; findings PLT-28). The usage page, the state matrix and the
// realistic "VPS task list" the stories of the list, the row and the group band share.
import { day, docsToday } from "./day";
import {
  Avatar,
  AvatarGroup,
  color,
  DateChip,
  GroupBand,
  LabelChip,
  List,
  ListRow,
  PriorityIcon,
  priorityLabels,
  radius,
  size,
  type,
  TaskStatusIcon,
  taskStatusLabels,
  type Key,
  type LabelValue,
  type ListRowProps,
  type Priority,
  type TaskStatus,
  type ListSelectionMode,
  type BusinessDate,
} from "@vps/ui";
import { dateChipName, dateChipTone, formatChipDate } from "@vps/ui/internal";
import { type CSSProperties, type PropsWithChildren, useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";
import { hairline, textStyle } from "./foundation-page";

export interface Task {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  labels: readonly LabelValue[];
  due?: BusinessDate;
  assignees: readonly string[];
}

/** Fictional work for a fictional professional-services firm. */
export const tasks: readonly Task[] = [
  {
    id: "t1",
    key: "NWH-131",
    title: "Reconcile Q3 timesheets against the Northwind statement of work",
    status: "in_progress",
    priority: "high",
    labels: [{ name: "Finance", color: "7" }],
    due: day("2026-12-08"),
    assignees: ["Ada Lovelace"],
  },
  {
    id: "t2",
    key: "HBR-042",
    title: "Draft the change order for the Harbour audit scope extension",
    status: "in_progress",
    priority: "urgent",
    labels: [{ name: "Contract", color: "2" }],
    due: day("2026-12-11"),
    assignees: ["Grace Hopper", "Alan Turing"],
  },
  {
    id: "t3",
    key: "PLN-217",
    title: "Review the staffing plan for the January engagement kick-off",
    status: "in_progress",
    priority: "medium",
    labels: [{ name: "Planning", color: "6" }],
    due: day("2026-12-18"),
    assignees: ["Priya Raman"],
  },
  {
    id: "t4",
    key: "FIN-088",
    title: "Update the rate card assumptions for fixed-fee projects",
    status: "in_progress",
    priority: "low",
    labels: [{ name: "Finance", color: "7" }],
    assignees: ["Marie Curie"],
  },
  {
    id: "t5",
    key: "NWH-140",
    title: "Confirm a client review slot for the data migration deliverable",
    status: "todo",
    priority: "high",
    labels: [
      { name: "Client", color: "1" },
      { name: "Delivery", color: "9" },
    ],
    due: day("2026-12-12"),
    assignees: ["Tomás Silva"],
  },
  {
    id: "t6",
    key: "OPS-301",
    title: "Collect expense receipts from the Lisbon workshop",
    status: "todo",
    priority: "none",
    labels: [],
    due: day("2027-01-05"),
    assignees: ["Lena Fischer"],
  },
  {
    id: "t7",
    key: "OPS-309",
    title: "Archive closed engagement folders and release the unused licences",
    status: "todo",
    priority: "low",
    labels: [{ name: "Admin", color: "neutral" }],
    assignees: ["Mei Tanaka"],
  },
  {
    id: "t8",
    key: "PLN-224",
    title:
      "Prepare the utilisation summary for the Monday leadership review, with the bench forecast and the leave calendar",
    status: "todo",
    priority: "medium",
    labels: [{ name: "Planning", color: "6" }],
    due: day("2026-12-14"),
    assignees: [
      "Wei Ming",
      "William Morris",
      "Luca Romano",
      "Priya Raman",
      "Omar Farouk",
    ],
  },
];

export const taskGroups = [
  { status: "in_progress", label: "In progress" },
  { status: "todo", label: "Todo" },
] as const;

/** The name a screen reader hears for the row: the title, then what the glyphs and chips say. */
export function taskName(task: Task): string {
  const parts = [
    task.title,
    taskStatusLabels[task.status],
    `${priorityLabels[task.priority]} priority`,
    ...task.labels.map((label) => label.name),
  ];
  if (task.due) {
    parts.push(
      dateChipName(
        formatChipDate(task.due, docsToday),
        dateChipTone(task.due, docsToday),
      ),
    );
  }
  parts.push(`Assigned to ${task.assignees.join(", ")}`);
  return parts.join(", ");
}

const keyStyle: CSSProperties = {
  ...textStyle(type.meta),
  color: color.text.muted,
  whiteSpace: "nowrap",
};

/** One task as a row: priority, key and status before the title, then chips, date, people. */
export function TaskRow({
  task,
  isCurrent,
  isDisabled,
  onAction,
}: {
  task: Task;
  isCurrent?: boolean;
  isDisabled?: boolean;
  onAction?: ListRowProps["onAction"];
}) {
  return (
    <ListRow
      id={task.id}
      title={task.title}
      textValue={taskName(task)}
      isCurrent={isCurrent}
      isDisabled={isDisabled}
      onAction={onAction}
      leading={
        <>
          <PriorityIcon priority={task.priority} decorative />
          <span style={keyStyle}>{task.key}</span>
          <TaskStatusIcon status={task.status} decorative />
        </>
      }
      meta={task.labels.map((label) => (
        <LabelChip key={label.name} color={label.color}>
          {label.name}
        </LabelChip>
      ))}
      trailing={
        <>
          {task.due ? <DateChip date={task.due} /> : null}
          {task.assignees.length > 1 ? (
            <AvatarGroup
              aria-label="Assignees"
              people={task.assignees.map((name) => ({ name }))}
              max={2}
            />
          ) : (
            <Avatar name={task.assignees[0] ?? "Unassigned"} />
          )}
        </>
      }
    />
  );
}

/** A frame as wide as a main sheet; the list scrolls inside it when it is given a height. */
export function ListFrame({
  children,
  height,
  width = size.overlay["dialog-lg"],
}: PropsWithChildren<{ height?: string; width?: string }>) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        blockSize: height,
        inlineSize: width,
        maxInlineSize: "100%",
        overflow: "hidden",
        border: hairline,
        borderRadius: radius.card,
        background: color.bg.surface,
      }}
    >
      {children}
    </div>
  );
}

export interface VpsTaskListProps {
  selectionMode?: ListSelectionMode;
  isSticky?: boolean;
  /** Keys that start checked. */
  defaultSelectedKeys?: Iterable<Key>;
  /** The key of the row that starts as the current one. */
  defaultCurrent?: Key;
  onAction?: (key: Key) => void;
  "aria-label"?: string;
}

/**
 * Two group bands by status and eight rows: status and priority glyphs, labels, a date chip
 * and assignee avatars. One row is current (open in a peek), two are checked.
 */
export function VpsTaskList({
  selectionMode = "multiple",
  isSticky = false,
  defaultSelectedKeys = ["t1", "t5"],
  defaultCurrent = "t2",
  onAction,
  "aria-label": label = "Tasks",
}: VpsTaskListProps) {
  const [current, setCurrent] = useState<Key>(defaultCurrent);
  return (
    <List
      aria-label={label}
      selectionMode={selectionMode}
      defaultSelectedKeys={new Set(defaultSelectedKeys)}
      onAction={(key) => {
        setCurrent(key);
        onAction?.(key);
      }}
    >
      {taskGroups.map((group) => {
        const rows = tasks.filter((task) => task.status === group.status);
        return (
          <GroupBand
            key={group.status}
            label={group.label}
            count={rows.length}
            isSticky={isSticky}
            glyph={<TaskStatusIcon status={group.status} decorative />}
          >
            {rows.map((task) => (
              <TaskRow key={task.id} task={task} isCurrent={current === task.id} />
            ))}
          </GroupBand>
        );
      })}
    </List>
  );
}

const rowVariants = [
  "row",
  "current",
  "checked",
  "checked and current",
  "disabled",
  "long title",
] as const;

function matrixCell(variant: string, state: MatrixState) {
  const task = (variant === "long title" ? tasks[7] : tasks[0]) as Task;
  const checked = variant.startsWith("checked");
  return (
    <ListFrame width={size.overlay["dialog-lg"]}>
      <List
        aria-label={`States: ${variant}, ${state}`}
        selectionMode="multiple"
        defaultSelectedKeys={new Set(checked ? [task.id] : [])}
      >
        <TaskRow
          task={task}
          isCurrent={variant === "current" || variant === "checked and current"}
          isDisabled={variant === "disabled"}
        />
      </List>
    </ListFrame>
  );
}

const rowStates = ["default", "hover", "pressed", "focus-visible"] as const;

export function ListRowStateMatrix() {
  return (
    <StateMatrix
      label="List row states"
      rows={rowVariants}
      rowHeading="Row"
      states={rowStates}
      target='[role="row"]'
      render={matrixCell}
    />
  );
}

export function ListRowPage() {
  return (
    <UsagePage
      title="List row"
      summary="One object in a list: a status glyph, a title and its details on a single line, edge to edge. Rows live in a List, which gives them arrow-key navigation and checking. The open row is neutral, never the accent."
      links="Linear ENG-006 §5, §6, §8, §13.4, §14.4a, §15.1, §16 item 1 · PLT-28 · ADR-013 · PLT-69"
      purposeNote="Use a list row for tasks, deliverables, people and any other long list a person scans. Open the VPS task list story for the full composition, in either theme and either density."
      purpose={
        <ListFrame>
          <VpsTaskList />
        </ListFrame>
      }
      anatomy={[
        [
          "List",
          "A React Aria GridList: role grid, rows with roving focus, an accessible name. It is as wide as its parent and scrolls on its own when it is given a height.",
        ],
        [
          "Row",
          "size.row.default tall: 44 in Comfortable and 32 in Compact, from the density token. Edge to edge, 16 px of padding at each side, no divider and no radius.",
        ],
        [
          "Checkbox",
          "At the start of every row when the list allows checking. Hidden until the row is hovered or focused, or any row is checked; always shown on touch screens.",
        ],
        [
          "Leading slot",
          "Before the title: a priority icon, a key in muted text and a status glyph.",
        ],
        [
          "Title",
          "Body-strong, one line. A long title ends in an ellipsis; the whole text is in the title attribute and in the row's name.",
        ],
        [
          "Meta slot",
          "After the title: label chips. It shrinks and is cut before the title is.",
        ],
        [
          "Trailing slot",
          "At the end: a date chip and an avatar or an avatar group. It never shrinks.",
        ],
        [
          "Current row",
          "The row whose object is open next to the list: bg.pressed with no visible outline (§22.1), and aria-current=true. No accent and no bar (PLT-28).",
        ],
        [
          "Checked row",
          "A selected row: bg.selected, the border.selected stroke and a ticked box. The tick says it too, so it is not colour alone.",
        ],
      ]}
      variantsNote="A plain row, a row with every slot filled, a current row, a checked row, a disabled row and a long title. Current and checked are different things: nothing is chosen when a row is current, and many rows can be checked while one is current."
      variants={
        <>
          <SpecimenRow label="rows">
            <ListFrame>
              <List
                aria-label="Row variants"
                selectionMode="multiple"
                defaultSelectedKeys={new Set(["t5"])}
              >
                <TaskRow task={tasks[0] as Task} />
                <TaskRow task={tasks[1] as Task} isCurrent />
                <TaskRow task={tasks[4] as Task} />
                <TaskRow task={tasks[5] as Task} isDisabled />
                <ListRow id="plain" title="A row with a title and nothing else" />
              </List>
            </ListFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Default, hover, pressed and focus-visible for a plain, current, checked, checked-and-current, disabled and long-title row. Hover, pressed and focus-visible are held here for the picture. Focus is a ring drawn inside the row, because the scrolling list clips anything outside it."
      states={<ListRowStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves focus into the list, to the row that had it last, and out of it. The rows are one tab stop.",
        ],
        [
          "Arrow Down or J, and Arrow Up or K",
          "Move to the next and the previous row, across groups. A collapsed group's rows are skipped; a disabled row is skipped.",
        ],
        ["Home and End", "Move to the first and the last row."],
        ["Space or X", "Checks or unchecks the focused row."],
        [
          "Shift + Arrow Down or Up",
          "Extends the checked rows from the last one checked.",
        ],
        [
          "Shift + click",
          "Checks every row from the last one checked to the one clicked.",
        ],
        ["Enter", "Runs the row's action: it opens the row's object."],
        [
          "Any other letter",
          "Is left for the app: a shortcut such as A or S can act on the focused row, which does not move.",
        ],
      ]}
      accessibility={[
        "The list is a grid with an accessible name; each row is a row with its own name: the title, then what the glyphs and chips say, such as Reconcile Q3 timesheets, In progress, High priority, Finance, Due 8 Dec, overdue.",
        "A checked row is aria-selected, and the checkbox has a name. The tick is a shape, so checked is never colour alone.",
        "The current row is aria-current=true, not selected: it is the row whose object is open, which is not the same as chosen. A screen reader announces it as current.",
        "The current row has no visible outline: the accepted exception of §22.1. The outline returns with prefers-contrast: more and in forced colours. A row that is both checked and current keeps the border.field stroke.",
        "A long title is cut for the eye only. The accessible name holds the whole text.",
        "Text holds 4.5:1 and glyphs, strokes and focus rings 3:1 on every fill a row takes, in both themes.",
        "Every row has a visible focus ring. Touch screens get a 44 px row and a 44 px checkbox target.",
        "Rows are not links: pressing one runs onAction, so the page decides whether that opens a peek or navigates.",
      ]}
      doItems={[
        "Compose the row from the slots; put the title in title, not in meta.",
        "Give every row a textValue that says what its glyphs and chips say.",
        "Make one row current when its object is open beside the list.",
        "Keep the title to one line and let it truncate.",
      ]}
      dontItems={[
        "Put an accent bar or an accent fill on the current row; it is neutral.",
        "Use the checked state to mean open, or current to mean chosen.",
        "Put a button or a link inside a row; the row is the control.",
        "Draw dividers between rows; space and hover separate them.",
      ]}
      stylesheets={[stylesheetOf("List")]}
    />
  );
}
