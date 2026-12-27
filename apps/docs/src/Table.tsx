// Components / Table (PLT-71; ENG-006 §6, §13, §14, §16). The usage page, the state matrix and the
// realistic "VPS capacity table" the stories of the table and its cells share.
import { day } from "./day";
import {
  color,
  DateCell,
  DurationCell,
  LabelsCell,
  NumberCell,
  PersonCell,
  PriorityCell,
  radius,
  size,
  StatusCell,
  Table,
  TableBody,
  TableColumn,
  TableGroup,
  TableHeader,
  TableRow,
  TaskStatusCell,
  TextCell,
  type SortDescriptor,
  type Key,
  type StatusLabelTone,
  type TableProps,
  type BusinessDate,
} from "@vps/ui";
import {
  defaultTableEmptyMessage,
  tableFirstColumnWidth,
  tableNumberColumnWidth,
} from "@vps/ui/internal";
import { type PropsWithChildren, type ReactNode, useMemo, useState } from "react";
import { expect, waitFor } from "storybook/test";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";
import { hairline } from "./foundation-page";

/** The data rows of a table, without the header row and without the empty or loading row. */
export const tableRows = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>('.vps-table__body [role="row"][data-key]'),
];

/** The names of the data rows, top to bottom: the text of each row's first cell, without the avatar. */
export const rowNames = (root: HTMLElement) =>
  tableRows(root).map((row) => row.querySelector(".vps-table-text")?.textContent ?? "");

/** The cell of a row, by its position: the checkbox cell is first when rows can be selected. */
export const cellOf = (row: HTMLElement, index: number) =>
  row.querySelector<HTMLElement>(`:scope > :nth-child(${index + 1})`) as HTMLElement;

/** React Aria moves focus on the next frame in some modalities, so wait for it. */
export const focusIs = (element: HTMLElement) =>
  waitFor(() => expect(element.contains(document.activeElement)).toBe(true));

export interface Person {
  id: string;
  name: string;
  role: string;
  /** Hours booked this week. */
  allocated: number;
  /** Hours the person can work this week. Zero while on leave. */
  available: number;
  /** The next day of leave, as a business date. */
  leave?: BusinessDate;
}

/** Fictional people at a fictional professional-services firm. */
export const people: readonly Person[] = [
  {
    id: "p1",
    name: "Ada Lovelace",
    role: "Engagement manager",
    allocated: 34,
    available: 40,
    leave: day("2026-12-23"),
  },
  {
    id: "p2",
    name: "Grace Hopper",
    role: "Principal consultant",
    allocated: 44,
    available: 40,
  },
  {
    id: "p3",
    name: "Alan Turing",
    role: "Senior consultant",
    allocated: 38,
    available: 40,
    leave: day("2027-01-04"),
  },
  {
    id: "p4",
    name: "Priya Raman",
    role: "Senior consultant",
    allocated: 24,
    available: 40,
    leave: day("2026-12-11"),
  },
  { id: "p5", name: "Marie Curie", role: "Consultant", allocated: 12, available: 40 },
  {
    id: "p6",
    name: "Tomás Silva",
    role: "Consultant",
    allocated: 40,
    available: 40,
    leave: day("2026-12-30"),
  },
  {
    id: "p7",
    name: "Lena Fischer",
    role: "Business analyst",
    allocated: 16,
    available: 32,
  },
  {
    id: "p8",
    name: "Mei Tanaka",
    role: "Business analyst",
    allocated: 0,
    available: 0,
    leave: day("2026-12-14"),
  },
  {
    id: "p9",
    name: "Wei Ming",
    role: "Associate",
    allocated: 30,
    available: 32,
    leave: day("2027-01-18"),
  },
  { id: "p10", name: "Luca Romano", role: "Consultant", allocated: 28, available: 40 },
];

/** Booked hours as a share of available hours, or nothing while the person has no hours. */
export function utilisation(person: Person): number | undefined {
  return person.available === 0 ? undefined : person.allocated / person.available;
}

const collator = new Intl.Collator("en");

/** Sorts a copy of the people by the descriptor: by name or by utilisation, as the stories allow. */
export function sortPeople(rows: readonly Person[], sort: SortDescriptor): Person[] {
  const direction = sort.direction === "descending" ? -1 : 1;
  const value = (person: Person) => utilisation(person) ?? Number.NEGATIVE_INFINITY;
  return [...rows].sort((a, b) =>
    sort.column === "utilisation"
      ? (value(a) - value(b)) * direction
      : collator.compare(a.name, b.name) * direction,
  );
}

const statusTones = {
  "On leave": "neutral",
  Available: "success",
  Booked: "info",
  "Over capacity": "warning",
} as const satisfies Record<string, StatusLabelTone>;

export function capacityStatus(person: Person): keyof typeof statusTones {
  const share = utilisation(person);
  if (share === undefined) return "On leave";
  if (share > 1) return "Over capacity";
  return share < 0.6 ? "Available" : "Booked";
}

const percent = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 0,
});
const percentText = (value: number) => percent.format(value);

/** The name a screen reader hears for the row: who, then what the glyphs and chips say. */
export function personName(person: Person): string {
  return person.name;
}

/** A frame as wide as a main sheet; the table scrolls inside it when it is given a height. */
export function TableFrame({
  children,
  height,
  width = "100%",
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

export interface CapacityTableProps extends Pick<
  TableProps,
  | "selectionMode"
  | "isStickyHeader"
  | "isFirstColumnSticky"
  | "isPending"
  | "loadingRowCount"
  | "renderEmptyState"
  | "onAction"
  | "disabledKeys"
  | "onSortChange"
  | "onColumnResizeEnd"
> {
  rows?: readonly Person[];
  /** Keys that start selected. */
  defaultSelectedKeys?: Iterable<Key>;
  /** The key of the row that starts as the current one. */
  defaultCurrent?: Key;
  defaultSort?: SortDescriptor;
  "aria-label"?: string;
}

/**
 * About ten people: avatar and name, a role, utilisation as a number, allocated and available
 * hours, a status label, and the next leave as a date chip. Sortable by name and utilisation.
 * One row is current (open in a peek) and two are selected.
 */
export function VpsCapacityTable({
  rows = people,
  selectionMode = "multiple",
  defaultSelectedKeys = ["p3", "p5"],
  defaultCurrent = "p2",
  defaultSort = { column: "name", direction: "ascending" },
  onAction,
  onSortChange,
  "aria-label": label = "Capacity",
  ...props
}: CapacityTableProps) {
  const [current, setCurrent] = useState<Key>(defaultCurrent);
  const [sort, setSort] = useState<SortDescriptor>(defaultSort);
  const sorted = useMemo(() => sortPeople(rows, sort), [rows, sort]);
  return (
    <Table
      {...props}
      aria-label={label}
      selectionMode={selectionMode}
      defaultSelectedKeys={new Set(defaultSelectedKeys)}
      sortDescriptor={sort}
      onSortChange={(next) => {
        setSort(next);
        onSortChange?.(next);
      }}
      onAction={(key) => {
        setCurrent(key);
        onAction?.(key);
      }}
    >
      <TableHeader>
        <TableColumn
          id="name"
          isRowHeader
          allowsSorting
          isResizable
          defaultWidth={tableFirstColumnWidth}
        >
          Person
        </TableColumn>
        <TableColumn id="role" isResizable defaultWidth="1fr">
          Role
        </TableColumn>
        <TableColumn
          id="utilisation"
          align="end"
          allowsSorting
          isResizable
          defaultWidth={tableNumberColumnWidth}
        >
          Utilisation
        </TableColumn>
        <TableColumn
          id="allocated"
          align="end"
          isResizable
          defaultWidth={tableNumberColumnWidth}
        >
          Allocated
        </TableColumn>
        <TableColumn
          id="available"
          align="end"
          isResizable
          defaultWidth={tableNumberColumnWidth}
        >
          Available
        </TableColumn>
        <TableColumn id="status" isResizable defaultWidth="1fr">
          Status
        </TableColumn>
        <TableColumn id="leave" defaultWidth="1fr">
          Next leave
        </TableColumn>
      </TableHeader>
      <TableBody items={sorted} dependencies={[current]}>
        {(person) => (
          <PersonRow key={person.id} person={person} isCurrent={current === person.id} />
        )}
      </TableBody>
    </Table>
  );
}

const roleGroups = [
  { name: "Leads", roles: ["Engagement manager", "Principal consultant"] },
  { name: "Consultants", roles: ["Senior consultant", "Consultant", "Associate"] },
  { name: "Analysts", roles: ["Business analyst"] },
].map(({ name, roles }) => ({
  name,
  people: people.filter(({ role }) => roles.includes(role)),
}));

/** The same people under a heading for each kind of role, with one column header (PLT-137). */
export function GroupedTable({
  selectionMode = "multiple",
  onExpandedChange,
  ...props
}: Pick<
  TableProps,
  | "selectionMode"
  | "onAction"
  | "onSelectionChange"
  | "onFocusedKeyChange"
  | "selectedKeys"
> & { onExpandedChange?: (group: string, isExpanded: boolean) => void }) {
  return (
    <Table {...props} aria-label="Capacity by role" selectionMode={selectionMode}>
      <TableHeader>
        <TableColumn id="name" isRowHeader defaultWidth={tableFirstColumnWidth}>
          Person
        </TableColumn>
        <TableColumn id="role" defaultWidth="1fr">
          Role
        </TableColumn>
        <TableColumn id="allocated" align="end" defaultWidth={tableNumberColumnWidth}>
          Allocated
        </TableColumn>
      </TableHeader>
      <TableBody>
        {roleGroups.map((group) => (
          <TableGroup
            key={group.name}
            label={group.name}
            count={group.people.length}
            defaultExpanded={group.name !== "Analysts"}
            onExpandedChange={(isExpanded) => onExpandedChange?.(group.name, isExpanded)}
          >
            {group.people.map((person) => (
              <TableRow key={person.id} id={person.id} textValue={person.name}>
                <PersonCell person={person} />
                <TextCell isMuted>{person.role}</TextCell>
                <DurationCell minutes={person.allocated * 60} />
              </TableRow>
            ))}
          </TableGroup>
        ))}
      </TableBody>
    </Table>
  );
}

/** A row with a very long name, for the truncation story. */
export function PersonRowLong() {
  const name = "Alexandrina Victoria Montgomery-Featherstonehaugh the Third of Lisbon";
  return (
    <TableRow id="long" textValue={name}>
      <PersonCell person={{ name }} />
      <TextCell isMuted>Principal consultant</TextCell>
    </TableRow>
  );
}

/** One person as a row. */
export function PersonRow({
  person,
  isCurrent,
  isDisabled,
}: {
  person: Person;
  isCurrent?: boolean;
  isDisabled?: boolean;
}) {
  const status = capacityStatus(person);
  return (
    <TableRow
      id={person.id}
      textValue={personName(person)}
      isCurrent={isCurrent}
      isDisabled={isDisabled}
    >
      <PersonCell person={{ name: person.name }} />
      <TextCell isMuted>{person.role}</TextCell>
      <NumberCell value={utilisation(person)} format={percentText} />
      <DurationCell minutes={person.allocated * 60} />
      <DurationCell minutes={person.available * 60} />
      <StatusCell tone={statusTones[status]}>{status}</StatusCell>
      <DateCell date={person.leave} />
    </TableRow>
  );
}

const rowVariants = [
  "row",
  "current",
  "selected",
  "selected and current",
  "disabled",
  "long name",
] as const;

function matrixCell(variant: string, state: MatrixState) {
  const base = people[0] as Person;
  const person: Person =
    variant === "long name"
      ? { ...base, name: "Alexandrina Victoria Montgomery-Featherstonehaugh" }
      : base;
  const selected = variant.startsWith("selected");
  return (
    <TableFrame width={size.overlay["dialog-lg"]}>
      <Table
        aria-label={`States: ${variant}, ${state}`}
        selectionMode="multiple"
        defaultSelectedKeys={new Set(selected ? [person.id] : [])}
      >
        <TableHeader>
          <TableColumn id="name" isRowHeader defaultWidth={tableFirstColumnWidth}>
            Person
          </TableColumn>
          <TableColumn id="utilisation" align="end" defaultWidth={tableNumberColumnWidth}>
            Utilisation
          </TableColumn>
          <TableColumn id="leave" defaultWidth="1fr">
            Next leave
          </TableColumn>
        </TableHeader>
        <TableBody>
          <TableRow
            id={person.id}
            textValue={person.name}
            isCurrent={variant === "current" || variant === "selected and current"}
            isDisabled={variant === "disabled"}
          >
            <PersonCell person={{ name: person.name }} />
            <NumberCell value={utilisation(person)} format={percentText} />
            <DateCell date={person.leave} />
          </TableRow>
        </TableBody>
      </Table>
    </TableFrame>
  );
}

const rowStates = ["default", "hover", "pressed", "focus-visible"] as const;

export function TableStateMatrix() {
  return (
    <StateMatrix
      label="Table row states"
      rows={rowVariants}
      rowHeading="Row"
      states={rowStates}
      target=".vps-table__body [role='row']"
      render={matrixCell}
    />
  );
}

/** Three columns, one of each header state: not sortable, sorted both ways, sortable. */
export function HeaderVariants() {
  const [sort, setSort] = useState<SortDescriptor>({
    column: "b",
    direction: "ascending",
  });
  return (
    <TableFrame width={size.overlay["dialog-lg"]}>
      <Table aria-label="Header variants" sortDescriptor={sort} onSortChange={setSort}>
        <TableHeader>
          <TableColumn id="a" isRowHeader defaultWidth="1fr">
            Not sortable
          </TableColumn>
          <TableColumn id="b" allowsSorting defaultWidth="1fr">
            Sorted
          </TableColumn>
          <TableColumn id="c" allowsSorting defaultWidth="1fr">
            Sortable
          </TableColumn>
          <TableColumn id="d" align="end" allowsSorting defaultWidth="1fr">
            Numbers
          </TableColumn>
        </TableHeader>
        <TableBody>
          <TableRow id="r1" textValue="Row one">
            <TextCell>Row one</TextCell>
            <TextCell>Second</TextCell>
            <TextCell>Third</TextCell>
            <NumberCell value={1234} />
          </TableRow>
        </TableBody>
      </Table>
    </TableFrame>
  );
}

const kindRows = [
  {
    id: "k1",
    text: "Reconcile Q3 timesheets",
    value: 1234.5,
    minutes: 150,
    person: "Ada Lovelace",
    labels: [
      { name: "Finance", color: "7" },
      { name: "Client", color: "1" },
    ],
    status: "Over capacity",
    task: "in_progress",
    priority: "high",
    date: day("2026-12-11"),
  },
  {
    id: "k2",
    text: undefined,
    value: undefined,
    minutes: undefined,
    person: undefined,
    labels: undefined,
    status: undefined,
    task: undefined,
    priority: undefined,
    date: undefined,
  },
] as const;

/** Every kind of cell, one filled row and one row of empty values. */
export function CellKinds() {
  return (
    <TableFrame>
      <Table aria-label="Cell kinds">
        <TableHeader>
          <TableColumn id="text" isRowHeader defaultWidth="1fr">
            Text
          </TableColumn>
          <TableColumn id="number" align="end" defaultWidth="1fr">
            Number
          </TableColumn>
          <TableColumn id="duration" align="end" defaultWidth="1fr">
            Duration
          </TableColumn>
          <TableColumn id="person" defaultWidth="1fr">
            Person
          </TableColumn>
          <TableColumn id="labels" defaultWidth="1fr">
            Labels
          </TableColumn>
          <TableColumn id="status" defaultWidth="1fr">
            Status
          </TableColumn>
          <TableColumn id="task" defaultWidth="1fr">
            Task status
          </TableColumn>
          <TableColumn id="priority" defaultWidth="1fr">
            Priority
          </TableColumn>
          <TableColumn id="date" defaultWidth="1fr">
            Date
          </TableColumn>
        </TableHeader>
        <TableBody items={kindRows}>
          {(row) => (
            <TableRow id={row.id} textValue={row.text ?? "Nothing set"}>
              <TextCell>{row.text}</TextCell>
              <NumberCell value={row.value} />
              <DurationCell minutes={row.minutes} />
              <PersonCell
                person={row.person === undefined ? undefined : { name: row.person }}
              />
              <LabelsCell labels={row.labels} />
              <StatusCell tone="warning">{row.status}</StatusCell>
              <TaskStatusCell status={row.task} />
              <PriorityCell priority={row.priority} />
              <DateCell date={row.date} />
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableFrame>
  );
}

/** What an empty table shows: a sentence, as an empty state composes it (PLT-49 builds the component). */
export function EmptyTable({ children }: { children?: ReactNode }) {
  return (
    <TableFrame>
      <Table
        aria-label="Empty"
        renderEmptyState={() => children ?? defaultTableEmptyMessage}
      >
        <TableHeader>
          <TableColumn id="name" isRowHeader defaultWidth="1fr">
            Person
          </TableColumn>
          <TableColumn id="utilisation" align="end" defaultWidth="1fr">
            Utilisation
          </TableColumn>
        </TableHeader>
        <TableBody items={[]}>{() => <></>}</TableBody>
      </Table>
    </TableFrame>
  );
}

export function LoadingTable({
  loadingLabel = "people",
}: {
  loadingLabel?: string;
} = {}) {
  return (
    <TableFrame>
      <Table aria-label="Loading" isPending loadingLabel={loadingLabel}>
        <TableHeader>
          <TableColumn id="name" isRowHeader defaultWidth="1fr">
            Person
          </TableColumn>
          <TableColumn id="utilisation" align="end" defaultWidth="1fr">
            Utilisation
          </TableColumn>
        </TableHeader>
        <TableBody items={[]}>{() => <></>}</TableBody>
      </Table>
    </TableFrame>
  );
}

export function TablePage() {
  return (
    <UsagePage
      title="Table"
      summary="A dense data table for planner and report views: a header row with sortable and resizable columns, then one row for each object, edge to edge. It is a React Aria grid, so the arrow keys move between cells. The open row is neutral, never the accent."
      links="Linear ENG-006 §4, §5, §6, §8, §13, §14.4a, §15.1, §16 item 1 · PLT-28 · ADR-013 · PLT-71"
      purposeNote="Use a table for people, projects, reports and any other set a person compares by column. Use a list when one line says it all. Open the VPS capacity table story for the full composition, in either theme and either density."
      purpose={
        <TableFrame>
          <VpsCapacityTable />
        </TableFrame>
      }
      anatomy={[
        [
          "Table",
          "A React Aria Table: role grid, cells with roving focus, an accessible name. It is as wide as its parent and scrolls inside it: sideways when the columns need more room, and up and down when it is given a height. The scroll region is a tab stop only while it scrolls.",
        ],
        [
          "Header row",
          "size.row.dense tall, in label type, with one bottom hairline. It can stay at the top while the rows scroll (isStickyHeader).",
        ],
        [
          "Column header",
          "A label, and for a sortable column a glyph: up or down while sorted, both ways on hover. The sorted header has aria-sort. A number column is right-aligned, header included.",
        ],
        [
          "Resizer",
          "A strip on the column's end edge. Its line shows on hover and focus, and in the accent while it is dragged. No column is narrower than tableColumnMinWidth.",
        ],
        [
          "Row",
          "size.row.default tall: 44 in Comfortable and 32 in Compact, the same token as the list row. Edge to edge, no divider and no radius.",
        ],
        [
          "Checkbox column",
          "At the start when the table allows selecting, with a select-all box in the header. A box shows when its row is hovered or focused, or any row is selected; always on touch screens.",
        ],
        [
          "Cell",
          "One line, cut with an ellipsis. The first column is the row header and reads a step stronger. Cell renderers cover text, numbers, a duration, a person, labels, a status, a task status, a priority and a date.",
        ],
        [
          "Number cell",
          "The numeric type: 13/20 medium with tabular figures, right-aligned, so digits line up down the column.",
        ],
        [
          "Duration cell",
          "A number cell for time: 2:30 to the eye, and 2 h 30 m to a screen reader.",
        ],
        [
          "Empty value",
          "A muted — for the eye, and None for a screen reader, as in the property row.",
        ],
        [
          "Current row",
          "The row whose object is open next to the table: bg.pressed with no visible outline (§22.1), and aria-current=true. No accent and no bar (PLT-28).",
        ],
        [
          "Selected row",
          "A checked row: bg.selected, the border.selected stroke and a ticked box. The tick says it too, so it is not colour alone.",
        ],
        [
          "Empty and loading",
          "No rows: the table's renderEmptyState. Loading with no rows: skeleton rows, never a spinner. The table is aria-busy while it loads.",
        ],
      ]}
      variantsNote="The header in each state, every kind of cell with a filled row and an empty one, a table with nothing to show, a table that is loading, and a table that is taller and wider than its container."
      variants={
        <>
          <SpecimenRow label="header">
            <HeaderVariants />
          </SpecimenRow>
          <SpecimenRow label="groups">
            <TableFrame>
              <GroupedTable />
            </TableFrame>
          </SpecimenRow>
          <SpecimenRow label="cells">
            <CellKinds />
          </SpecimenRow>
          <SpecimenRow label="empty">
            <EmptyTable />
          </SpecimenRow>
          <SpecimenRow label="loading">
            <LoadingTable />
          </SpecimenRow>
        </>
      }
      statesNote="Default, hover, pressed and focus-visible for a plain, current, selected, selected-and-current, disabled and long-name row. Hover, pressed and focus-visible are held here for the picture. Focus is a ring drawn inside the cell, because the scrolling container clips anything outside it."
      states={<TableStateMatrix />}
      keyboard={[
        [
          "On a group heading",
          "Enter opens or closes the group, Arrow Right opens it and Arrow Left closes it. On a row, Arrow Left goes to its heading. Arrow Up and Down go through every group.",
        ],
        [
          "Tab",
          "Moves focus into the table, to the cell that had it last, and out of it. The cells are one tab stop.",
        ],
        [
          "Arrow keys",
          "Move to the next cell in that direction. A disabled row is skipped.",
        ],
        ["J and K", "Move down and up, as Arrow Down and Arrow Up do."],
        ["Home and End", "Move to the first and the last cell of the row."],
        ["Space or X", "Selects or clears the focused row."],
        [
          "Shift + Arrow Down or Up",
          "Extends the selected rows from the last one selected.",
        ],
        [
          "Shift + click",
          "Selects every row from the last one selected to the one clicked.",
        ],
        ["Enter", "On a row: runs the row's action. On a sortable header: sorts by it."],
        [
          "Arrow Right from a header, then Enter",
          "Arrow Right from a resizable header goes to its resizer. Enter starts resizing; Arrow Left and Arrow Right change the width by ten pixels; Enter or Escape ends.",
        ],
        [
          "Any other letter",
          "Is left for the app: a shortcut such as A or S can act on the focused row, which does not move.",
        ],
      ]}
      accessibility={[
        "A table with groups is a treegrid: a heading says whether it is open and how many rows it has, and its rows are one level below it. A heading cannot be selected, and Select all leaves it out.",
        "The table is a grid with an accessible name. Column headers are columnheader cells; the first column's cells are rowheader cells, so a screen reader says who the row is about.",
        "A sorted header has aria-sort of ascending or descending. The glyph is a shape, so the order is never colour alone.",
        "A selected row is aria-selected, and the checkbox has a name that says which row. The tick is a shape, so selected is never colour alone.",
        "The current row is aria-current=true, not selected: it is the row whose object is open, which is not the same as chosen.",
        "The current row has no visible outline: the accepted exception of §22.1. The outline returns with prefers-contrast: more and in forced colours. A row that is both checked and current keeps the border.field stroke.",
        "A long text is cut for the eye only. The cell holds the whole text, and the title attribute repeats it.",
        "An empty value is announced as None.",
        "Text holds 4.5:1 and glyphs, strokes and focus rings 3:1 on every fill a row or header takes, in both themes.",
        "Every cell, header and resizer has a visible focus state. Touch screens get 44 px rows and 44 px checkbox targets.",
        "While loading, the table is aria-busy and the skeleton is announced as Loading.",
      ]}
      doItems={[
        "Name the table, and name each column in sentence case with one or two words.",
        "Set align=end on number columns and use NumberCell, so digits line up and the header sits over them.",
        "Make the first column the row header, and give each row a textValue that says who or what it is.",
        "Make one row current when its object is open beside the table.",
        "Give the table a height when the header must stay in view.",
      ]}
      dontItems={[
        "Put an accent bar or an accent fill on the current row; it is neutral.",
        "Use selected to mean open, or current to mean chosen.",
        "Wrap text in a cell; it is cut with an ellipsis.",
        "Draw dividers between rows; space and hover separate them.",
        "Show a spinner while loading; the skeleton keeps the table's shape.",
      ]}
      stylesheets={[stylesheetOf("Table"), stylesheetOf("TableCells")]}
    />
  );
}
