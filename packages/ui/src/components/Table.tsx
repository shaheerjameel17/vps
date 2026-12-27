// Table (Linear ENG-006 §4, §5, §6, §8, §13.1, §13.2, §13.4, §14.4a, §15.1, §16 item 1; ADR-013;
// PLT-71). The table is a React Aria Table: role="grid", cells reached with the arrow keys, Home
// and End, a selection model with Space and Shift ranges, sortable column headers that set
// aria-sort, and resizable columns inside a ResizableTableContainer. The look is ours.
//
// The row keeps the three states of the List row apart (PLT-69):
//  * hover is a neutral fill;
//  * current is the row whose object is open next to the table: a neutral fill with
//    no visible outline (§22.1), and aria-current="true". It is not selection (PLT-28);
//  * selected is the selection model: aria-selected, a ticked checkbox and the accent fill, so
//    it is never colour alone (§8).
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  CheckboxButton,
  CheckboxField,
  Cell,
  Column,
  ColumnResizer,
  ResizableTableContainer,
  Row,
  Table as AriaTable,
  TableBody as AriaTableBody,
  TableHeader as AriaTableHeader,
  useTableOptions,
  VisuallyHidden,
} from "react-aria-components";
import { ArrowDown, ArrowUp, ArrowUpDown, Icon } from "../icons";
import {
  sizeColumnLabel,
  sizeColumnMin,
  sizeColumnNumber,
  space48,
} from "../tokens/generated/numbers";
import type { ColumnSize, Key, Selection, SortDescriptor } from "../types";
import { Announcement } from "./Announcement";
import { CheckboxMark } from "./Checkbox";
import { loadingText } from "./loadingText";
import { useRowKeys, withoutTypeAhead } from "./rowKeys";
import {
  ariaSelection,
  enabledKeysIn,
  keyOf,
  selectedSet,
  useAnchoredSelection,
  useFocusedRowKey,
} from "./selection";
import { defaultLoadingRowCount, SkeletonRows } from "./Skeleton";

export type TableSelectionMode = "none" | "multiple";
export type TableAlign = "start" | "end";

// A column's width is a number of pixels to React Aria, which cannot take a CSS variable. The
// widths below come from the generated numeric token constants (PLT-91, audit A-17).

/**
 * The narrowest a column can be dragged to: `size.column.min` (`space.64` plus `space.32`).
 * It keeps a short word and the sort glyph on screen.
 */
export const tableColumnMinWidth = sizeColumnMin;
/** The default width of the first column: `size.column.label`, which §5 sets for grids. */
export const tableFirstColumnWidth = sizeColumnLabel;
/** A column of numbers: `size.column.number`, which fits a short header and its sort glyph. */
export const tableNumberColumnWidth = sizeColumnNumber;
/** The checkbox column: `space.48` is the row's start padding, the target and a gap. */
export const tableCheckColumnWidth = space48;

/** What a screen reader hears when the table is loading. */
export const tableLoadingText = "Loading";
/** What the table says when it has no rows and no `renderEmptyState`. */
export const defaultTableEmptyMessage = "Nothing to show";
export { defaultLoadingRowCount };

interface TableStatus {
  isPending: boolean;
  loadingLabel?: string;
  loadingRowCount: number;
  renderEmptyState?: () => ReactNode;
}
const TableStatusContext = createContext<TableStatus>({
  isPending: false,
  loadingRowCount: defaultLoadingRowCount,
});

/**
 * Whether the element's content is wider or taller than the element, so that it scrolls. Axe
 * wants a scrolling region to be reachable by the keyboard (scrollable-region-focusable), and
 * the cells have their own focus, so the region is a tab stop only while it scrolls, as the
 * command palette's results are (PLT-66).
 */
function useScrollsWhenNeeded(ref: React.RefObject<HTMLDivElement | null>) {
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () =>
      setScrolls(
        element.scrollHeight > element.clientHeight ||
          element.scrollWidth > element.clientWidth,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, [ref]);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (scrolls) element.tabIndex = 0;
    else element.removeAttribute("tabindex");
  }, [ref, scrolls]);
}

/** Every column's width, by the column's `id`. */
type ColumnWidths = Map<Key, ColumnSize>;

export interface TableProps {
  /** The keys of the checked rows, for a controlled table. */
  selectedKeys?: Selection;
  defaultSelectedKeys?: Selection;
  /** Hears the keys of every checked row; the select-all box reports each row's key. */
  onSelectionChange?: (keys: Set<string>) => void;
  /** Rows that cannot be checked or opened. */
  disabledKeys?: Iterable<Key>;
  /** Opens a row: runs on Enter and on a press, with the row's key. */
  onAction?: (key: Key) => void;
  /** Hears the key of the row that currently holds focus, or `null` when focus leaves. */
  onFocusedKeyChange?: (key: Key | null) => void;
  /** The column the rows are sorted by, and which way. Sorting the rows is yours. */
  sortDescriptor?: SortDescriptor;
  /** Hears the column and direction a header press asks for. */
  onSortChange?: (descriptor: SortDescriptor) => void;
  /** Names the table for assistive technology: "Capacity". Required. */
  "aria-label": string;
  /** `multiple` adds a checkbox column with a select-all box. It is `none` unless set. */
  selectionMode?: TableSelectionMode;
  /** The header stays at the top while the rows scroll. Give the table a height to scroll. */
  isStickyHeader?: boolean;
  /** The first column, and the checkbox column, stay at the start while the table scrolls sideways. */
  isFirstColumnSticky?: boolean;
  /** The rows are on their way: with no rows yet, skeleton rows are drawn and the table is busy. */
  isPending?: boolean;
  /** What is on its way, as it reads after "Loading" (ENG-006 §20.3): "projects". */
  loadingLabel?: string;
  /** How many skeleton rows to draw while loading. */
  loadingRowCount?: number;
  /** What to show when there are no rows. A sentence, or an empty state. */
  renderEmptyState?: () => ReactNode;
  /** Runs while a column is being dragged, with every column's width. */
  onColumnResize?: (widths: ColumnWidths) => void;
  /** Runs when a column drag or keyboard resize ends. Keep the widths to restore them later. */
  onColumnResizeEnd?: (widths: ColumnWidths) => void;
  /** A `TableHeader` and a `TableBody`. */
  children: ReactNode;
}

/**
 * The table. It is as wide as its parent and scrolls inside it: sideways when the columns are
 * wider than the room, and up and down when it is given a height. Arrow keys move between
 * cells, Home and End go to the ends of the row, Ctrl+Home and Ctrl+End to the first and last
 * cell, Space toggles the row's checkbox, Shift+click and Shift+Arrow extend the selection, and
 * Enter on a sortable header sorts. A column is resized by dragging its edge, or by Tab to the
 * resizer, then Enter and the arrow keys.
 */
/** React Aria's column widths, with our keys. */
const widthsOf = (widths: Map<string | number, ColumnSize>): ColumnWidths =>
  new Map([...widths].map(([key, width]) => [keyOf(key), width]));

/** Data table built on React Aria Table with sorting, selection, sticky header, and loading announcements. */
export function Table({
  selectionMode = "none",
  isStickyHeader = false,
  isFirstColumnSticky = false,
  isPending = false,
  loadingLabel,
  loadingRowCount = defaultLoadingRowCount,
  renderEmptyState,
  onColumnResize,
  onColumnResizeEnd,
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  disabledKeys,
  onAction,
  onFocusedKeyChange,
  sortDescriptor,
  onSortChange,
  children,
  "aria-label": ariaLabel,
}: TableProps) {
  const container = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement | HTMLDivElement>(null);
  const [anchoredKeys, rememberSelection] = useAnchoredSelection(selectedKeys);
  useRowKeys(table);
  useFocusedRowKey(table, '.vps-table__body [role="row"]', onFocusedKeyChange);
  useScrollsWhenNeeded(container);
  // React Aria does not pass aria-busy on, so it is set on the grid element itself.
  useEffect(() => {
    const element = table.current;
    if (!element) return;
    if (isPending) element.setAttribute("aria-busy", "true");
    else element.removeAttribute("aria-busy");
  }, [isPending]);
  return (
    <TableStatusContext.Provider
      value={{ isPending, loadingLabel, loadingRowCount, renderEmptyState }}
    >
      <ResizableTableContainer
        ref={container}
        className="vps-table-container"
        onResize={onColumnResize && ((widths) => onColumnResize(widthsOf(widths)))}
        onResizeEnd={
          onColumnResizeEnd && ((widths) => onColumnResizeEnd(widthsOf(widths)))
        }
        data-sticky-header={isStickyHeader ? "" : undefined}
        data-sticky-column={isFirstColumnSticky ? "" : undefined}
        data-selectable={selectionMode === "multiple" ? "" : undefined}
      >
        <AriaTable
          aria-label={ariaLabel}
          selectedKeys={anchoredKeys}
          defaultSelectedKeys={ariaSelection(defaultSelectedKeys)}
          onSelectionChange={(keys) => {
            rememberSelection(keys);
            onSelectionChange?.(
              selectedSet(keys, () =>
                enabledKeysIn(table.current, ".vps-table__body .vps-table__row"),
              ),
            );
          }}
          disabledKeys={disabledKeys}
          onRowAction={onAction && ((key) => onAction(keyOf(key)))}
          sortDescriptor={sortDescriptor}
          onSortChange={
            onSortChange &&
            (({ column, direction }) =>
              onSortChange({ column: keyOf(column), direction }))
          }
          ref={table}
          className="vps-table"
          selectionMode={selectionMode}
          // Checking is by the checkbox and Space; a press on the row runs its action.
          selectionBehavior="toggle"
        >
          {children}
        </AriaTable>
      </ResizableTableContainer>
      {isPending ? (
        <Announcement
          text={loadingLabel ? loadingText(loadingLabel) : tableLoadingText}
        />
      ) : null}
    </TableStatusContext.Provider>
  );
}

/** The select-all box in the header and the row's box share one drawing. */
function SelectBox({ label }: { label: string }) {
  return (
    <CheckboxField slot="selection" aria-label={label} className="vps-table__check">
      <CheckboxButton className="vps-checkbox__button vps-table__check-button">
        {({ isSelected, isIndeterminate }) => (
          <span className="vps-checkbox__box">
            {isSelected || isIndeterminate ? (
              <CheckboxMark indeterminate={isIndeterminate} />
            ) : null}
          </span>
        )}
      </CheckboxButton>
    </CheckboxField>
  );
}

export interface TableHeaderProps {
  /** The `TableColumn`s, in the order of the cells in every row. */
  children: ReactNode;
}

/** The header row. With checking on, it starts with the select-all column. */
export function TableHeader({ children }: TableHeaderProps) {
  const { selectionMode, selectionBehavior } = useTableOptions();
  const checks = selectionMode === "multiple" && selectionBehavior === "toggle";
  return (
    <AriaTableHeader className="vps-table__head">
      {checks ? (
        <Column
          id="vps-table-select"
          width={tableCheckColumnWidth}
          minWidth={tableCheckColumnWidth}
          maxWidth={tableCheckColumnWidth}
          className="vps-table__column vps-table__column--check"
        >
          <SelectBox label="Select all" />
        </Column>
      ) : null}
      {children}
    </AriaTableHeader>
  );
}

export interface TableColumnProps {
  /** Identifies the column: in `sortDescriptor` and in the resize widths. */
  id?: Key;
  /** The column's name as text, when `children` alone does not say it. */
  textValue?: string;
  /** The starting width of an uncontrolled column. */
  defaultWidth?: ColumnSize;
  /** The width of a controlled column. */
  width?: ColumnSize;
  /** The widest the column can be dragged to, in pixels. */
  maxWidth?: number;
  /** The column's name, in sentence case: "Utilisation". One line; a long name is cut. */
  children: string;
  /** `end` right-aligns the column, its header and its cells: use it for numbers (§4). */
  align?: TableAlign;
  /**
   * The row's name: the cell of this column is read as the row header, so a screen reader says
   * who the row is about when it moves between rows. Set it on one column, the first.
   */
  isRowHeader?: boolean;
  /** Pressing the header sorts by this column and sets aria-sort. Sorting is yours: see `onSortChange`. */
  allowsSorting?: boolean;
  /** A visible resizer on the column's end. It shows on hover and focus. */
  isResizable?: boolean;
  /** The narrowest the column can be dragged to, in pixels. `tableColumnMinWidth` unless set. */
  minWidth?: number;
}

const sortGlyphs = { ascending: ArrowUp, descending: ArrowDown } as const;

/** A column header. Set `allowsSorting` and `isResizable` for the behaviours of §6. */
export function TableColumn({
  children,
  align = "start",
  isRowHeader,
  allowsSorting,
  isResizable,
  minWidth = tableColumnMinWidth,
  ...props
}: TableColumnProps) {
  return (
    <Column
      {...props}
      isRowHeader={isRowHeader}
      allowsSorting={allowsSorting}
      minWidth={minWidth}
      // The arrows land on the header cell, not on the resizer inside it, so Enter sorts. The
      // resizer is the next Tab stop (React Aria moves focus to a child by default).
      focusMode="cell"
      className="vps-table__column"
      data-align={align}
    >
      {({ sortDirection }) => (
        <div className="vps-table__column-content" data-align={align}>
          <span className="vps-table__column-label" title={children}>
            {children}
          </span>
          {allowsSorting ? (
            <span
              className="vps-table__sort"
              data-direction={sortDirection}
              aria-hidden="true"
            >
              <Icon
                icon={sortDirection ? sortGlyphs[sortDirection] : ArrowUpDown}
                size="sm"
                color="inherit"
              />
            </span>
          ) : null}
          {isResizable ? (
            <ColumnResizer className="vps-table__resizer" aria-label="Resize">
              <span className="vps-table__resizer-line" aria-hidden="true" />
            </ColumnResizer>
          ) : null}
        </div>
      )}
    </Column>
  );
}

export interface TableBodyProps<T extends object> {
  /** The data, when the rows are made by a function. Each needs an `id`, or give `TableRow` one. */
  items?: Iterable<T>;
  /** `TableRow`s, or a function that makes one from each of `items`. */
  children: ReactNode | ((item: T) => ReactNode);
  /** Values the row function reads that are not in `items`, so rows redraw when they change. */
  dependencies?: readonly unknown[];
}

function TableSkeleton({ count, label }: { count: number; label: string }) {
  return (
    <div className="vps-table__skeleton">
      <VisuallyHidden>{label}</VisuallyHidden>
      <SkeletonRows shape="table" count={count} />
    </div>
  );
}

/**
 * The rows. With none, it shows the table's `renderEmptyState`, or, while the table is
 * loading, skeleton rows. A skeleton, never a spinner (§7).
 */
export function TableBody<T extends object>({
  items,
  children,
  dependencies,
}: TableBodyProps<T>) {
  const { isPending, loadingLabel, loadingRowCount, renderEmptyState } =
    useContext(TableStatusContext);
  return (
    <AriaTableBody
      className="vps-table__body"
      items={items}
      dependencies={dependencies}
      renderEmptyState={() =>
        isPending ? (
          <TableSkeleton
            count={loadingRowCount}
            label={loadingLabel ? loadingText(loadingLabel) : tableLoadingText}
          />
        ) : (
          <div className="vps-table__empty">
            {renderEmptyState ? renderEmptyState() : defaultTableEmptyMessage}
          </div>
        )
      }
    >
      {children}
    </AriaTableBody>
  );
}

export interface TableRowProps {
  /** The row's key. It is what `onAction`, `selectedKeys` and `disabledKeys` hold. */
  id: Key;
  /**
   * What the row is about, in words: "Ayesha Khan". The row is named by its row header cell,
   * and the checkbox is named "Select" followed by that name.
   */
  textValue: string;
  /** The row's object is open next to the table. Neutral fill, aria-current. */
  isCurrent?: boolean;
  isDisabled?: boolean;
  /** Runs on Enter and on a press of the row. */
  onAction?: () => void;
  /** The `TableCell`s, one for each column, in the order of the header. */
  children: ReactNode;
}

/** One row. With checking on, it starts with a checkbox cell. */
export function TableRow({
  id,
  textValue,
  isCurrent,
  isDisabled,
  onAction,
  children,
}: TableRowProps) {
  const { selectionMode, selectionBehavior } = useTableOptions();
  const checks = selectionMode === "multiple" && selectionBehavior === "toggle";
  return (
    <Row
      id={id}
      className="vps-table__row"
      textValue={withoutTypeAhead(textValue)}
      isDisabled={isDisabled}
      onAction={onAction}
      data-current={isCurrent ? "" : undefined}
      // Row does not pass aria-current on, so it is set on the row element itself.
      ref={(row) => {
        if (!row) return;
        if (isCurrent) row.setAttribute("aria-current", "true");
        else row.removeAttribute("aria-current");
      }}
    >
      {checks ? (
        <Cell className="vps-table__cell vps-table__cell--check">
          <SelectBox label="Select" />
        </Cell>
      ) : null}
      {children}
    </Row>
  );
}

export interface TableCellProps {
  /** What the cell shows. Use the cell renderers for the usual kinds. */
  children?: ReactNode;
  /** `end` right-aligns the cell: match the column's `align`. */
  align?: TableAlign;
  /** The cell is `type.numeric`: tabular figures at 13/20 in the medium weight. */
  isNumeric?: boolean;
}

/**
 * One cell. Its content sits on one line and is cut with an ellipsis; give the whole text in
 * a `title` where the content is text. Use `TextCell`, `NumberCell` and the other cell
 * renderers for the usual kinds.
 */
export function TableCell({ children, align = "start", isNumeric }: TableCellProps) {
  return (
    <Cell
      className="vps-table__cell"
      data-align={align}
      data-numeric={isNumeric ? "" : undefined}
    >
      <div className="vps-table__cell-content" data-align={align}>
        {children}
      </div>
    </Cell>
  );
}
