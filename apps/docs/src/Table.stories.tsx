import type { Meta, StoryObj } from "@storybook/react-vite";
import { size, Table, TableBody, TableColumn, TableHeader } from "@vps/ui";
import { tableColumnMinWidth } from "@vps/ui/internal";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  cellOf,
  CellKinds,
  EmptyTable,
  focusIs,
  GroupedTable,
  LoadingTable,
  people,
  PersonRowLong,
  rowNames,
  TableFrame,
  TablePage,
  TableStateMatrix,
  tableRows,
  utilisation,
  VpsCapacityTable,
} from "./Table";

const meta = {
  title: "Components/Table",
  component: Table,
  args: {
    "aria-label": "Capacity",
    selectionMode: "multiple",
    isStickyHeader: false,
    isFirstColumnSticky: false,
    isPending: false,
    loadingLabel: "people",
    loadingRowCount: 6,
    children: null,
  },
  argTypes: {
    "aria-label": { control: "text" },
    selectionMode: { control: "inline-radio", options: ["none", "multiple"] },
    isStickyHeader: { control: "boolean" },
    isFirstColumnSticky: { control: "boolean" },
    isPending: { control: "boolean" },
    loadingLabel: { control: "text" },
    loadingRowCount: { control: { type: "number", min: 1, max: 12 } },
    children: { control: false },
    renderEmptyState: { control: false },
    onAction: { control: false },
    onSortChange: { control: false },
    onColumnResize: { control: false },
    onColumnResizeEnd: { control: false },
    sortDescriptor: { control: false },
    selectedKeys: { control: false },
    defaultSelectedKeys: { control: false },
    onSelectionChange: { control: false },
    disabledKeys: { control: false },
  },
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

const person = (index: number) => people[index] as (typeof people)[number];

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <TablePage />,
};

/** Switch selecting, the sticky header and column, and loading in the Controls panel. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <TableFrame height={size.panel.properties}>
      <VpsCapacityTable
        aria-label={args["aria-label"]}
        selectionMode={args.selectionMode}
        isStickyHeader={args.isStickyHeader}
        isFirstColumnSticky={args.isFirstColumnSticky}
        isPending={args.isPending}
        loadingRowCount={args.loadingRowCount}
        rows={args.isPending ? [] : people}
      />
    </TableFrame>
  ),
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <TableStateMatrix />,
};

/** About ten people, one current row and two selected, sortable by name and utilisation. */
export const VpsCapacityTableStory: Story = {
  name: "VPS capacity table",
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <VpsCapacityTable />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Capacity" });
    const rows = tableRows(grid);
    await expect(rows).toHaveLength(10);
    // Headers: seven columns and the select-all box, with the sort order on the sorted one.
    const headers = within(grid).getAllByRole("columnheader");
    await expect(headers).toHaveLength(8);
    const person = within(grid).getByRole("columnheader", { name: /^Person/ });
    await expect(person).toHaveAttribute("aria-sort", "ascending");
    await expect(
      within(grid).getByRole("columnheader", { name: /^Utilisation/ }),
    ).toHaveAttribute("aria-sort", "none");
    await expect(
      within(grid).getByRole("columnheader", { name: /^Role/ }),
    ).not.toHaveAttribute("aria-sort");
    // The first column names each row.
    await expect(within(grid).getAllByRole("rowheader")).toHaveLength(10);
    await expect(
      within(grid).getByRole("rowheader", { name: "Grace Hopper" }),
    ).toBeVisible();
    // Sorted by name.
    await expect(rowNames(grid)).toEqual(
      people.map((one) => one.name).sort((a, b) => a.localeCompare(b)),
    );
    // One current row, which is not the same as selected.
    const current = rows.filter((row) => row.hasAttribute("aria-current"));
    await expect(current).toHaveLength(1);
    await expect(current[0]).toHaveAttribute("aria-current", "true");
    await expect(current[0]).toHaveAttribute("aria-selected", "false");
    await expect(
      within(current[0] as HTMLElement).getByRole("rowheader"),
    ).toHaveTextContent("Grace Hopper");
    // Two rows are selected, each with a named checkbox that is checked.
    const selected = rows.filter((row) => row.getAttribute("aria-selected") === "true");
    await expect(selected).toHaveLength(2);
    await expect(
      within(grid).getByRole("checkbox", { name: "Select Alan Turing" }),
    ).toBeChecked();
    await expect(
      within(grid).getByRole("checkbox", { name: "Select all" }),
    ).toBePartiallyChecked();
    // Numbers, a status, a date chip with its tone and an empty value.
    await expect(within(grid).getAllByText("95%")).toHaveLength(1);
    await expect(within(grid).getByText("Over capacity")).toBeVisible();
    await expect(within(grid).getByText("Due 11 Dec, soon")).toBeInTheDocument();
    await expect(within(grid).getAllByText("None").length).toBeGreaterThan(0);
    // It fits: the container does not scroll, so it is not a tab stop.
    await expect(canvasElement.querySelector(".vps-table-container")).not.toHaveAttribute(
      "tabindex",
    );
  },
};

/** Arrows move between cells, Home and End along a row, Space selects, Shift+Arrow extends. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <VpsCapacityTable defaultSelectedKeys={[]} defaultCurrent="" />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Capacity" });
    const rows = tableRows(grid);
    const row = (index: number) => rows[index] as HTMLElement;
    const selected = () =>
      rows.filter((one) => one.getAttribute("aria-selected") === "true").length;

    // The name cell of the first row: the checkbox column is cell 0.
    cellOf(row(0), 1).focus();
    await focusIs(cellOf(row(0), 1));
    await userEvent.keyboard("{ArrowRight}");
    await focusIs(cellOf(row(0), 2));
    await userEvent.keyboard("{ArrowDown}");
    await focusIs(cellOf(row(1), 2));
    await userEvent.keyboard("{ArrowLeft}");
    await focusIs(cellOf(row(1), 1));
    await userEvent.keyboard("{ArrowUp}");
    await focusIs(cellOf(row(0), 1));
    // End goes to the last cell of the row, Home to the first.
    await userEvent.keyboard("{End}");
    await focusIs(cellOf(row(0), 7));
    await userEvent.keyboard("{Home}");
    await focusIs(cellOf(row(0), 0));

    // Space selects the focused row and clears it again.
    cellOf(row(1), 1).focus();
    await focusIs(cellOf(row(1), 1));
    await expect(selected()).toBe(0);
    await userEvent.keyboard(" ");
    await expect(row(1)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard(" ");
    await expect(row(1)).toHaveAttribute("aria-selected", "false");
    // Shift+Arrow extends the selection.
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    await expect(selected()).toBe(3);
    await expect(row(3)).toHaveAttribute("aria-selected", "true");
  },
};

/** The checkbox selects, select-all selects all, and Shift+click selects the range. */
export const SelectingRows: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <VpsCapacityTable defaultSelectedKeys={[]} defaultCurrent="" onAction={fn()} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Capacity" });
    const rows = tableRows(grid);
    const row = (index: number) => rows[index] as HTMLElement;
    const selected = () =>
      rows.filter((one) => one.getAttribute("aria-selected") === "true");
    const user = userEvent.setup();

    await expect(selected()).toHaveLength(0);
    // Each checkbox has the row's name and selects its row.
    await user.click(within(grid).getByRole("checkbox", { name: "Select Alan Turing" }));
    await expect(row(1)).toHaveAttribute("aria-selected", "true");
    await expect(
      within(grid).getByRole("checkbox", { name: "Select all" }),
    ).toBePartiallyChecked();
    // Shift+click a row further down selects every row between.
    await user.keyboard("{Shift>}");
    await user.click(cellOf(row(4), 2));
    await user.keyboard("{/Shift}");
    await expect(selected().map((one) => rows.indexOf(one))).toEqual([1, 2, 3, 4]);
    // Select all selects every row, then clears them.
    const all = within(grid).getByRole("checkbox", { name: "Select all" });
    await user.click(all);
    await expect(selected()).toHaveLength(10);
    await expect(all).toBeChecked();
    await user.click(all);
    await expect(selected()).toHaveLength(0);
  },
};

const onSort = fn();

/** Pressing a sortable header sorts and reports the new order; the data is sorted by the page. */
export const Sorting: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <VpsCapacityTable onSortChange={onSort} defaultSelectedKeys={[]} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    onSort.mockClear();
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Capacity" });
    const names = () => rowNames(grid);
    const header = (name: RegExp) => within(grid).getByRole("columnheader", { name });

    // Utilisation: first press sorts ascending. Mei Tanaka has no hours, so she is first.
    await userEvent.click(header(/^Utilisation/));
    await waitFor(() =>
      expect(onSort).toHaveBeenLastCalledWith({
        column: "utilisation",
        direction: "ascending",
      }),
    );
    await expect(header(/^Utilisation/)).toHaveAttribute("aria-sort", "ascending");
    await expect(header(/^Person/)).toHaveAttribute("aria-sort", "none");
    await expect(names()[0]).toBe("Mei Tanaka");
    await expect(names()[9]).toBe("Grace Hopper");
    // A second press reverses it.
    await userEvent.click(header(/^Utilisation/));
    await waitFor(() =>
      expect(onSort).toHaveBeenLastCalledWith({
        column: "utilisation",
        direction: "descending",
      }),
    );
    await expect(header(/^Utilisation/)).toHaveAttribute("aria-sort", "descending");
    await expect(names()[0]).toBe("Grace Hopper");
    // The keyboard sorts too: focus the Person header and press Enter.
    header(/^Person/).focus();
    await focusIs(header(/^Person/));
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(onSort).toHaveBeenLastCalledWith({ column: "name", direction: "ascending" }),
    );
    await expect(names()[0]).toBe("Ada Lovelace");
    // Role is not sortable: pressing it reports nothing.
    onSort.mockClear();
    await userEvent.click(header(/^Role/));
    await expect(onSort).not.toHaveBeenCalled();
    await expect(utilisation(person(0))).toBeCloseTo(0.85);
  },
};

/** A column is resized from the keyboard: Tab to its resizer, Enter, the arrows, Enter. */
export const ResizingColumns: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom: "Needs layout: jsdom reports every column as 0 wide.",
  },
  render: () => (
    <TableFrame>
      <VpsCapacityTable defaultSelectedKeys={[]} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Capacity" });
    const header = within(grid).getByRole("columnheader", { name: /^Person/ });
    const resizer = header.querySelector<HTMLInputElement>('input[type="range"]');
    await expect(resizer).not.toBeNull();
    const width = () => header.getBoundingClientRect().width;
    const before = width();
    // The header cell takes focus, and Arrow Right goes on to its resizer.
    header.focus();
    await focusIs(header);
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(resizer).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(width()).toBeGreaterThan(before));
    // And narrower again, but never narrower than the minimum.
    const wider = width();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowLeft}".repeat(40));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(width()).toBeLessThan(wider));
    await expect(width()).toBeGreaterThanOrEqual(tableColumnMinWidth - 1);
    await expect(width()).toBeLessThanOrEqual(tableColumnMinWidth + 1);
    // The Next leave column has no resizer.
    const leave = within(grid).getByRole("columnheader", { name: /^Next leave/ });
    await expect(leave.querySelector('input[type="range"]')).toBeNull();
  },
};

/** Numbers use tabular figures and are right-aligned, and the header sits over them. */
export const NumberAlignment: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <VpsCapacityTable defaultSelectedKeys={[]} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Capacity" });
    const rows = tableRows(grid);
    const header = within(grid).getByRole("columnheader", { name: /^Utilisation/ });
    await expect(getComputedStyle(header).textAlign).toBe("end");
    const label = header.querySelector(".vps-table__column-label") as HTMLElement;
    const right = (element: Element) => element.getBoundingClientRect().right;
    for (const row of rows) {
      const cell = cellOf(row, 3);
      const style = getComputedStyle(cell);
      await expect(style.textAlign).toBe("end");
      await expect(style.fontVariantNumeric).toContain("tabular-nums");
      await expect(Number.parseFloat(style.fontWeight)).toBe(500);
      const figures = cell.querySelector(".vps-table-number");
      if (figures)
        await expect(Math.abs(right(figures) - right(label))).toBeLessThanOrEqual(1);
    }
    // A text cell is left-aligned and is not tabular.
    const text = getComputedStyle(cellOf(rows[0] as HTMLElement, 2));
    await expect(text.textAlign).not.toBe("end");
    await expect(text.fontVariantNumeric).not.toContain("tabular-nums");
  },
};

/** Every kind of cell: text, number, duration, person, labels, status, task status, priority, date, and empty. */
export const CellKindsStory: Story = {
  name: "Cell kinds",
  parameters: { layout: "padded" },
  render: () => <CellKinds />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Cell kinds" });
    await expect(within(grid).getByText("Reconcile Q3 timesheets")).toBeVisible();
    await expect(within(grid).getByText("1,234.5")).toBeVisible();
    // A duration is 2:30 in the grid and "2 h 30 m" to a screen reader.
    await expect(within(grid).getByText("2:30")).toHaveAttribute("aria-hidden", "true");
    await expect(
      within(grid).getByRole("gridcell", { name: "2 h 30 m" }),
    ).toBeInTheDocument();
    await expect(within(grid).getByText("Finance")).toBeVisible();
    await expect(within(grid).getByText("In progress")).toBeVisible();
    await expect(within(grid).getByText("High")).toBeVisible();
    await expect(within(grid).getByText("Over capacity")).toBeVisible();
    // The second row is all empty values: nine cells say "None" and show a dash.
    const empty = tableRows(grid)[1] as HTMLElement;
    await expect(within(empty).getAllByText("None")).toHaveLength(9);
    await expect(within(empty).getAllByText("—")).toHaveLength(9);
  },
};

/** A long name is cut with an ellipsis, and the whole name stays in the title and the row's name. */
export const LongName: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom reports every scroll and client width as 0, so truncation cannot be measured.",
  },
  render: () => (
    <TableFrame width={size.overlay["dialog-md"]}>
      <Table aria-label="Long name">
        <TableHeader>
          <TableColumn id="name" isRowHeader defaultWidth="1fr">
            Person
          </TableColumn>
          <TableColumn id="role" defaultWidth="1fr">
            Role
          </TableColumn>
        </TableHeader>
        <TableBody>
          <PersonRowLong />
        </TableBody>
      </Table>
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const full = "Alexandrina Victoria Montgomery-Featherstonehaugh the Third of Lisbon";
    const row = view.getByRole("row", { name: full });
    const text = row.querySelector(".vps-table-text") as HTMLElement;
    await expect(text).toHaveTextContent(full);
    await expect(text).toHaveAttribute("title", full);
    await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
    await expect(getComputedStyle(text).textOverflow).toBe("ellipsis");
  },
};

/** A disabled row is skipped by the arrows, cannot be selected, and says so. */
export const DisabledRow: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <VpsCapacityTable disabledKeys={["p3"]} defaultSelectedKeys={[]} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const rows = tableRows(canvasElement);
    // Sorted by name, Alan Turing is the second row.
    await expect(rows[1]).toHaveAttribute("aria-disabled", "true");
    cellOf(rows[0] as HTMLElement, 1).focus();
    await userEvent.keyboard("{ArrowDown}");
    await focusIs(cellOf(rows[2] as HTMLElement, 1));
    await userEvent.click(rows[1] as HTMLElement);
    await expect(rows[1]).not.toHaveAttribute("aria-selected", "true");
  },
};

/** The header stays at the top while the rows scroll under it. */
export const StickyHeader: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout and scrolling: jsdom never overflows, so the region does not become scrollable.",
  },
  render: () => (
    <TableFrame height={size.panel.properties}>
      <VpsCapacityTable isStickyHeader defaultSelectedKeys={[]} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const container = canvasElement.querySelector(".vps-table-container") as HTMLElement;
    await waitFor(() => expect(container).toHaveAttribute("tabindex", "0"));
    await expect(container.scrollHeight).toBeGreaterThan(container.clientHeight);
    container.scrollTop = container.scrollHeight;
    const header = within(container).getAllByRole("columnheader")[1] as HTMLElement;
    await waitFor(() =>
      expect(
        Math.abs(
          header.getBoundingClientRect().top - container.getBoundingClientRect().top,
        ),
      ).toBeLessThanOrEqual(1),
    );
    // The last row is in view, under the header.
    const last = tableRows(container).at(-1) as HTMLElement;
    await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      container.getBoundingClientRect().bottom + 1,
    );
  },
};

/** The table scrolls sideways inside a narrow container; the first column can stay in view. */
export const HorizontalOverflow: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout and scrolling: jsdom never overflows, so the region does not become scrollable.",
  },
  render: () => (
    <TableFrame width={size.overlay["dialog-sm"]}>
      <VpsCapacityTable isFirstColumnSticky defaultSelectedKeys={["p3"]} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    const container = canvasElement.querySelector(".vps-table-container") as HTMLElement;
    // It scrolls, so the region is a tab stop (and only while it scrolls).
    await waitFor(() => expect(container).toHaveAttribute("tabindex", "0"));
    await expect(container.scrollWidth).toBeGreaterThan(container.clientWidth);
    container.scrollLeft = container.scrollWidth;
    const rows = tableRows(container);
    const name = cellOf(rows[0] as HTMLElement, 1);
    const check = cellOf(rows[0] as HTMLElement, 0);
    const left = container.getBoundingClientRect().left;
    await waitFor(() =>
      expect(Math.abs(check.getBoundingClientRect().left - left)).toBeLessThanOrEqual(1),
    );
    // The name stays beside the checkbox, in view, while the last column is scrolled to.
    await expect(
      Math.abs(name.getBoundingClientRect().left - check.getBoundingClientRect().right),
    ).toBeLessThanOrEqual(1);
    const last = cellOf(rows[0] as HTMLElement, 7);
    await expect(last.getBoundingClientRect().right).toBeLessThanOrEqual(
      container.getBoundingClientRect().right + 1,
    );
  },
};

/** No rows: the table says so, in words. */
export const EmptyState: Story = {
  parameters: { layout: "padded" },
  render: () => <EmptyTable />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Empty" });
    await expect(within(grid).getByText("Nothing to show")).toBeVisible();
    await expect(tableRows(grid)).toHaveLength(0);
    await expect(grid).not.toHaveAttribute("aria-busy");
  },
};

/** Loading with no rows yet: skeleton rows, never a spinner, and announces what is loading. */
export const LoadingState: Story = {
  parameters: { layout: "padded" },
  render: () => <LoadingTable loadingLabel="people" />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const grid = view.getByRole("grid", { name: "Loading" });
    await expect(grid).toHaveAttribute("aria-busy", "true");
    await expect(within(grid).queryByRole("status")).toBeNull();
    const skeleton = grid.querySelector(".vps-table__skeleton") as HTMLElement;
    await expect(skeleton).not.toBeNull();
    await expect(skeleton.querySelectorAll(".vps-skeleton-row")).toHaveLength(6);
    await expect(tableRows(grid)).toHaveLength(0);
    await expect(canvasElement.querySelector(".vps-spinner")).toBeNull();
    await waitFor(() => {
      const announcer = document.querySelector(".vps-announcer");
      expect(announcer?.textContent).toBe("Loading people");
    });
  },
};

const onGroupAction = fn();
const onGroupSelect = fn();
const onGroupFocus = fn();
const onGroupToggle = fn();

/** Group rows under one header: the arrow keys cross groups, and a heading opens and closes. */
export const Groups: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <GroupedTable
        onAction={onGroupAction}
        onSelectionChange={onGroupSelect}
        onFocusedKeyChange={onGroupFocus}
        onExpandedChange={onGroupToggle}
      />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    for (const spy of [onGroupAction, onGroupSelect, onGroupFocus, onGroupToggle])
      spy.mockClear();
    const grid = within(canvasElement).getByRole("treegrid", {
      name: "Capacity by role",
    });
    const heading = (name: string) => within(grid).getByRole("row", { name });
    await expect(within(grid).getAllByRole("columnheader")).toHaveLength(4);
    // Two of three groups are open: three headings, and two and six rows.
    await waitFor(() => expect(tableRows(grid)).toHaveLength(11));
    await expect(heading("Leads 2")).toHaveAttribute("aria-expanded", "true");
    await expect(heading("Analysts 2")).toHaveAttribute("aria-expanded", "false");
    await expect(heading("Leads 2")).toHaveAttribute("aria-level", "1");
    const place = (name: string) =>
      ["aria-level", "aria-posinset", "aria-setsize"].map((attribute) =>
        within(grid).getByRole("row", { name }).getAttribute(attribute),
      );
    await expect(place("Ada Lovelace")).toEqual(["2", "1", "2"]);
    await expect(place("Alan Turing")).toEqual(["2", "1", "6"]);
    await expect(place("Consultants 6")).toEqual(["1", "2", "3"]);
    await expect(heading("Leads 2")).not.toHaveAttribute("aria-selected");

    // From the last row of the first group, down is the next heading, then its first row.
    const grace = within(grid).getByRole("row", { name: "Grace Hopper" });
    grace.focus();
    await focusIs(grace);
    await expect(onGroupFocus).toHaveBeenLastCalledWith("p2");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(heading("Consultants 6")).toHaveFocus());
    await expect(onGroupFocus).toHaveBeenLastCalledWith(null);
    await userEvent.keyboard("j");
    const alan = within(grid).getByRole("row", { name: "Alan Turing" });
    await waitFor(() => expect(alan).toHaveFocus());

    // Left goes to the heading, Left again closes it, and Right opens it.
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(heading("Consultants 6")).toHaveFocus());
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(tableRows(grid)).toHaveLength(5));
    await expect(onGroupToggle).toHaveBeenLastCalledWith("Consultants", false);
    await expect(heading("Consultants 6")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(tableRows(grid)).toHaveLength(11));

    // X and Space do not select a heading, and Enter closes it without an action.
    await userEvent.keyboard("x");
    await userEvent.keyboard(" ");
    await expect(onGroupSelect).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(tableRows(grid)).toHaveLength(5));
    await expect(onGroupAction).not.toHaveBeenCalled();

    // A press opens a group, and a press on a row is still the row's action.
    await userEvent.click(heading("Analysts 2"));
    await waitFor(() => expect(tableRows(grid)).toHaveLength(7));
    await userEvent.click(within(grid).getByText("Lena Fischer"));
    await expect(onGroupAction.mock.calls).toEqual([["p7"]]);
  },
};

/** Select all takes the rows of the open groups, and a Shift range crosses a heading. */
export const GroupSelection: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <TableFrame>
      <GroupedTable onSelectionChange={onGroupSelect} />
    </TableFrame>
  ),
  play: async ({ canvasElement }) => {
    onGroupSelect.mockClear();
    const view = within(canvasElement);
    await userEvent.click(view.getByRole("checkbox", { name: "Select all" }));
    const chosen = () => [...(onGroupSelect.mock.lastCall?.[0] as Set<string>)].sort();
    await expect(chosen()).toEqual(["p1", "p10", "p2", "p3", "p4", "p5", "p6", "p9"]);
    await expect(view.getByRole("checkbox", { name: "Select all" })).toBeChecked();
    await userEvent.click(view.getByRole("checkbox", { name: "Select all" }));
    await expect(chosen()).toEqual([]);

    const grace = view.getByRole("row", { name: "Grace Hopper" });
    grace.focus();
    await focusIs(grace);
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    await expect(chosen()).toEqual(["p2", "p3"]);
  },
};
