// Board, Board column and Board card (Linear ENG-006 §6, §8, §14.2, §16 items 1, 5 and 9;
// ADR-013; PLT-36, PLT-77). Each column is a React Aria GridList and each card a GridListItem,
// so a card is a row: Up and Down, Home and End, type-ahead, Enter and press are React Aria's.
// Selection is off (`selectionMode="none"`): a press or Enter always opens the card, as on the
// Inbox item. There is no checkbox.
//
// React Aria has no composite that spans several collections, so `Board` adds two things and
// no ARIA of its own:
//  * Left and Right move to the card nearest in vertical position in the next column that has
//    one. It only moves DOM focus; React Aria follows it.
//  * The board's cards are one tab stop. Each GridList would be a tab stop of its own, so the
//    columns that are not active render with `tabIndex={-1}`, through React Aria's `render`
//    prop. The column headers' buttons are ordinary tab stops.
//
// Columns and cards tell the board they are there through context, so a Fragment, a condition
// or a component of your own around them changes nothing (PLT-86). A card can only register
// once its GridList renders it, so a column with content always renders its GridList, hidden
// while it holds no card.
// Drag and drop is not part of this component.
import {
  Children,
  createContext,
  Fragment,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Button as AriaButton,
  GridList,
  GridListItem,
  useLocale,
} from "react-aria-components";
import {
  PriorityIcon,
  priorityLabels,
  TaskStatusIcon,
  taskStatusLabels,
  type Priority,
  type TaskStatus,
} from "../glyphs";
import { Ban, Calendar, Ellipsis, Icon, Plus, SquareCheck, Timer } from "../icons";
import type { BusinessDate, Key, LabelValue, Person } from "../types";
import { Avatar } from "./Avatar";
import { currentDate, noDateText, parseBusinessDate } from "./businessDate";
import { useToday, useVultoLocale } from "./VultoProvider";
import { IconButton } from "./Button";
import { DateChip, dateChipName, dateChipTone, formatChipDate } from "./DateChip";
import { formatDuration } from "./duration";
import { LabelChip } from "./LabelChip";
import { MenuTrigger } from "./Menu";
import { keyOf, rowKeyFromTarget } from "./selection";

interface BoardContextValue {
  /** The registration key of the column whose card is the board's tab stop. */
  activeColumn: string | undefined;
  /** A column with a card that can take focus is on the board, until the returned call. */
  addColumn: (key: string, element: Element) => () => void;
  onAction?: (key: Key) => void;
}

interface ColumnContextValue {
  /** Whether this column holds the board's tab stop. */
  isTabStop: boolean;
  /** A card is in the column, until the returned call. */
  addCard: (key: string, isEnabled: boolean) => () => void;
}

const BoardContext = createContext<BoardContextValue | undefined>(undefined);
const ColumnContext = createContext<ColumnContextValue | undefined>(undefined);

const cardSelector = '[role="row"]:not([data-disabled])';

/** A map that a child adds itself to, and leaves when the returned call runs. */
function useRegistry<T>() {
  const [entries, setEntries] = useState<ReadonlyMap<string, T>>(() => new Map());
  const add = useCallback((key: string, value: T) => {
    setEntries((all) => new Map(all).set(key, value));
    return () =>
      setEntries((all) => {
        const rest = new Map(all);
        rest.delete(key);
        return rest;
      });
  }, []);
  return [entries, add] as const;
}

/** The key of the element that comes first in the document. */
function firstInDocument(elements: ReadonlyMap<string, Element>): string | undefined {
  let first: [string, Element] | undefined;
  for (const entry of elements) {
    const follows =
      first &&
      entry[1].compareDocumentPosition(first[1]) & Node.DOCUMENT_POSITION_FOLLOWING;
    if (!first || follows) first = entry;
  }
  return first?.[0];
}

/** An item's own key, as `List` and `Table` read it. */
function itemKey(item: object, index: number): string | number {
  const { key, id } = item as { key?: string | number; id?: string | number };
  return key ?? id ?? index;
}

const middle = (element: Element) => {
  const { top, height } = element.getBoundingClientRect();
  return top + height / 2;
};

/** The card in the next non-empty column, in the given direction, nearest in height. */
function nearestCard(board: Element, from: Element, step: 1 | -1): HTMLElement | null {
  const columns = [...board.querySelectorAll("[data-board-column]")];
  const start = columns.findIndex((column) => column.contains(from));
  if (start < 0) return null;
  const target = middle(from);
  for (let index = start + step; columns[index]; index += step) {
    const cards = [
      ...(columns[index]?.querySelectorAll<HTMLElement>(cardSelector) ?? []),
    ];
    let best: HTMLElement | null = null;
    for (const card of cards) {
      if (!best || Math.abs(middle(card) - target) < Math.abs(middle(best) - target)) {
        best = card;
      }
    }
    if (best) return best;
  }
  return null;
}

export interface BoardProps<T extends object = object> {
  /** Names the board for assistive technology: "Tasks". Required. */
  "aria-label": string;
  /** Opens a card: runs on a press and on Enter, with the card's key. */
  onAction?: (key: Key) => void;
  /** Hears the key of the card that currently holds focus, or `null` when focus leaves. */
  onFocusedKeyChange?: (key: Key | null) => void;
  /** The data, when the columns are made by a function. Each needs an `id`. */
  items?: Iterable<T>;
  /** `BoardColumn`s, or a function that makes one from each of `items`. */
  children: ReactNode | ((item: T) => ReactNode);
}

/**
 * Columns side by side, scrolling sideways when they do not fit. Up and Down move between the
 * cards of a column, Home and End go to its first and last card, Left and Right move to the
 * nearest card in the next column that has one, and the cards are one tab stop.
 */
export function Board<T extends object>({
  "aria-label": label,
  onAction,
  onFocusedKeyChange,
  items,
  children,
}: BoardProps<T>) {
  // The columns with a card that can take focus, by their registration key.
  const [occupied, addColumn] = useRegistry<Element>();
  const [focusedColumn, setFocusedColumn] = useState<string>();
  const [firstColumn, setFirstColumn] = useState<string>();
  const lastFocusedKey = useRef<Key | null>(null);
  const { direction } = useLocale();
  // After every render, as columns can change places without joining or leaving.
  useLayoutEffect(() => setFirstColumn(firstInDocument(occupied)));
  const activeColumn =
    focusedColumn !== undefined && occupied.has(focusedColumn)
      ? focusedColumn
      : firstColumn;

  const reportFocusedKey = (key: Key | null) => {
    if (key === lastFocusedKey.current) return;
    lastFocusedKey.current = key;
    onFocusedKeyChange?.(key);
  };

  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const { target, currentTarget } = event;
    // Only from a card: not from a header button, and not from an open menu.
    if (!(target instanceof Element) || target.getAttribute("role") !== "row") return;
    if (!currentTarget.contains(target)) return;
    event.preventDefault();
    event.stopPropagation();
    const forward = (event.key === "ArrowRight") !== (direction === "rtl");
    nearestCard(currentTarget, target, forward ? 1 : -1)?.focus();
  };

  const onFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
    const { target } = event;
    if (onFocusedKeyChange) {
      reportFocusedKey(rowKeyFromTarget(target, '[role="row"]'));
    }
    if (target.getAttribute("role") !== "row") return;
    const column = target.closest("[data-board-column]");
    for (const [key, element] of occupied) {
      if (element === column) setFocusedColumn(key);
    }
  };

  const onBlurCapture = (event: FocusEvent<HTMLDivElement>) => {
    if (!onFocusedKeyChange) return;
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      reportFocusedKey(null);
    }
  };

  const columns =
    typeof children === "function"
      ? [...(items ?? [])].map((item, index) => (
          <Fragment key={itemKey(item, index)}>{children(item)}</Fragment>
        ))
      : children;

  return (
    <BoardContext value={{ activeColumn, addColumn, onAction }}>
      <div
        className="vps-board"
        role="group"
        aria-label={label}
        onKeyDownCapture={onKeyDownCapture}
        onFocusCapture={onFocusCapture}
        onBlurCapture={onBlurCapture}
      >
        {columns}
      </div>
    </BoardContext>
  );
}

export interface BoardColumnProps<T extends object = object> {
  /** The status the column holds: its glyph and its default name. */
  status: TaskStatus;
  /** The column's name. It is the status's name unless set. */
  name?: string;
  /** Identifies the column on its board. It is the status unless set. */
  id?: string;
  /** Adds a task: the header's "+", and the ghost "+" of an empty column. */
  onAdd?: () => void;
  /** The "…" menu's items: `MenuItem`, `MenuSection`, `MenuSeparator`. No menu, no button. */
  menu?: ReactNode;
  /** Hears the chosen menu item by its key. */
  onMenuAction?: (key: Key) => void;
  /** The data, when the cards are made by a function. Each needs an `id`. */
  items?: Iterable<T>;
  /** Values the card function reads that are not in `items`, so cards redraw when they change. */
  dependencies?: readonly unknown[];
  /** `BoardCard`s, or a function that makes one from each of `items`. */
  children?: ReactNode | ((item: T) => ReactNode);
}

/** "Todo, 4 tasks": the group's accessible name. */
export function boardColumnName(name: string, count: number): string {
  return `${name}, ${count} ${count === 1 ? "task" : "tasks"}`;
}

export function BoardColumn<T extends object>({
  status,
  name = taskStatusLabels[status],
  id,
  onAdd,
  menu,
  onMenuAction,
  items,
  dependencies,
  children,
}: BoardColumnProps<T>) {
  const board = useContext(BoardContext);
  const columnId = id ?? status;
  const instance = useId();
  const root = useRef<HTMLDivElement>(null);
  const data = useMemo(() => items && [...items], [items]);
  // Whether each registered card can take focus.
  const [cards, addCard] = useRegistry<boolean>();
  const [isMounted, setMounted] = useState(false);
  useLayoutEffect(() => setMounted(true), []);

  // What the column was given. It decides whether there is a grid at all.
  const given = data ? data.length : Children.toArray(children as ReactNode).length;
  // What it holds. Nothing has registered on a server or in the first render.
  const count = isMounted ? cards.size : given;
  const hasFocusable = [...cards.values()].some(Boolean);
  const addColumn = board?.addColumn;
  useLayoutEffect(() => {
    if (!hasFocusable || !root.current) return;
    return addColumn?.(instance, root.current);
  }, [addColumn, instance, hasFocusable]);

  const isTabStop = board === undefined || board.activeColumn === instance;
  const column = useMemo(() => ({ isTabStop, addCard }), [isTabStop, addCard]);
  return (
    <div
      ref={root}
      className="vps-board-column"
      role="group"
      aria-label={boardColumnName(name, count)}
      data-board-column={columnId}
    >
      <div className="vps-board-column__header">
        <TaskStatusIcon status={status} size="md" decorative />
        <span className="vps-board-column__name" title={name}>
          {name}
        </span>
        {/* The group's name already says the count. */}
        <span className="vps-board-column__count" aria-hidden="true">
          {count}
        </span>
        <span className="vps-board-column__actions">
          {menu ? (
            <MenuTrigger
              aria-label={`${name} column options`}
              placement="bottom end"
              onAction={onMenuAction}
              trigger={
                <IconButton
                  icon={Ellipsis}
                  label={`${name} column options`}
                  variant="ghost"
                  size="sm"
                />
              }
            >
              {menu}
            </MenuTrigger>
          ) : null}
          {onAdd ? (
            <IconButton
              icon={Plus}
              label={`Add task to ${name}`}
              variant="ghost"
              size="sm"
              onPress={onAdd}
            />
          ) : null}
        </span>
      </div>
      <div className="vps-board-column__body">
        {given > 0 ? (
          <ColumnContext value={column}>
            <GridList
              aria-label={`${name} tasks`}
              className="vps-board-column__cards"
              items={data}
              dependencies={dependencies}
              selectionMode="none"
              keyboardNavigationBehavior="arrow"
              onAction={board?.onAction && ((key) => board.onAction?.(keyOf(key)))}
              render={(props) => (
                <div
                  {...props}
                  hidden={count === 0}
                  tabIndex={isTabStop ? props.tabIndex : -1}
                />
              )}
            >
              {children}
            </GridList>
          </ColumnContext>
        ) : null}
        {count === 0 && onAdd ? (
          <AriaButton
            className="vps-board-column__ghost"
            aria-label={`Add the first task to ${name}`}
            onPress={onAdd}
          >
            <Icon icon={Plus} size="md" color="inherit" />
          </AriaButton>
        ) : null}
      </div>
    </div>
  );
}

export interface BoardCardProps {
  /** The card's key: what `onAction` receives. */
  id: Key;
  /** The task's key as people say it: "NWH-131". */
  taskKey: string;
  /** The title. Two lines, then an ellipsis; the whole text stays in the card's name. */
  title: string;
  status: TaskStatus;
  /** Who the task is assigned to. Left out, no avatar shows. */
  assignee?: Person;
  priority?: Priority;
  /** The due date. A done or cancelled task's date has no urgency tone. */
  dueDate?: BusinessDate;
  subtasks?: { done: number; total: number };
  /** The estimate in whole minutes (DOM-008). */
  estimateMinutes?: number;
  labels?: readonly LabelValue[];
  /** Why the task is blocked. Setting it shows the blocked chip (ENG-006 §6). */
  blockedReason?: string;
  /** The day the task was created. */
  createdOn?: BusinessDate;
  /** The card's task is open next to the board. Neutral fill and stroke, aria-current. */
  isCurrent?: boolean;
  isDisabled?: boolean;
  /** Runs on a press and on Enter, as well as the board's `onAction`. */
  onAction?: () => void;
}

const isClosed = (status: TaskStatus) => status === "done" || status === "cancelled";

/** An optional date that was given. `null` from a server means there is none. */
const isSet = <T,>(date: T | null | undefined): date is T =>
  date !== undefined && date !== null;

/** What the due date says: "Due 12 Dec, soon", or "No date". */
function dueName(
  dueDate: BusinessDate,
  status: TaskStatus,
  today: BusinessDate,
  locale: string | undefined,
): string {
  const text = formatChipDate(dueDate, today, locale);
  if (parseBusinessDate(dueDate) === null) return text;
  return dateChipName(text, isClosed(status) ? "default" : dateChipTone(dueDate, today));
}

/** "Created 7 Dec", or "No date". */
function createdText(
  createdOn: BusinessDate,
  today: BusinessDate,
  locale: string | undefined,
): string {
  const text = formatChipDate(createdOn, today, locale);
  return parseBusinessDate(createdOn) === null ? text : `Created ${text}`;
}

/**
 * What the card shows besides its key and title, in words. It is the row's description, so
 * the name stays short and nothing drawn is lost to a screen reader.
 */
export function boardCardDescription(
  {
    status,
    assignee,
    priority,
    dueDate,
    subtasks,
    estimateMinutes,
    labels,
    blockedReason,
    createdOn,
  }: Omit<BoardCardProps, "id" | "taskKey" | "title">,
  { today = currentDate(), locale }: { today?: BusinessDate; locale?: string } = {},
): string {
  return [
    taskStatusLabels[status],
    assignee && `Assigned to ${assignee.name}`,
    blockedReason && `Blocked: ${blockedReason}`,
    priority && `Priority: ${priorityLabels[priority]}`,
    isSet(dueDate) && dueName(dueDate, status, today, locale),
    subtasks && `${subtasks.done} of ${subtasks.total} sub-tasks done`,
    estimateMinutes !== undefined && `Estimate ${formatDuration(estimateMinutes)}`,
    labels?.length && `Labels: ${labels.map((label) => label.name).join(", ")}`,
    isSet(createdOn) && createdText(createdOn, today, locale),
  ]
    .filter(Boolean)
    .join(". ");
}

export function BoardCard(props: BoardCardProps) {
  const {
    id,
    taskKey,
    title,
    status,
    assignee,
    priority,
    dueDate,
    subtasks,
    estimateMinutes,
    labels,
    blockedReason,
    createdOn,
    isCurrent,
    isDisabled,
    onAction,
  } = props;
  const today = useToday();
  const locale = useVultoLocale();
  const column = useContext(ColumnContext);
  const isTabStop = column?.isTabStop ?? true;
  const descriptionId = useId();
  const registration = useId();
  const addCard = column?.addCard;
  useLayoutEffect(
    () => addCard?.(registration, !isDisabled),
    [addCard, registration, isDisabled],
  );
  const hasChips = Boolean(
    blockedReason ||
    priority ||
    isSet(dueDate) ||
    subtasks ||
    estimateMinutes !== undefined ||
    labels?.length,
  );
  return (
    <GridListItem
      id={id}
      className="vps-board-card"
      textValue={`${taskKey} ${title}`}
      isDisabled={isDisabled}
      onAction={onAction}
      data-current={isCurrent ? "" : undefined}
      // GridListItem does not pass aria-current on, so it is set on the row element itself.
      ref={(row) => {
        if (!row) return;
        if (isCurrent) row.setAttribute("aria-current", "true");
        else row.removeAttribute("aria-current");
      }}
      // The description is set here, not with React Aria's `description` slot, which would
      // add it to the row's name: the name is the key and title only.
      render={(domProps) => (
        <div
          {...domProps}
          aria-describedby={descriptionId}
          tabIndex={isTabStop ? domProps.tabIndex : -1}
        />
      )}
    >
      <div className="vps-board-card__content">
        <div className="vps-board-card__top">
          <span className="vps-board-card__key">{taskKey}</span>
          {assignee ? <Avatar name={assignee.name} src={assignee.avatarSrc} /> : null}
        </div>
        <div className="vps-board-card__heading">
          <span className="vps-board-card__status">
            <TaskStatusIcon status={status} size="sm" />
          </span>
          <span className="vps-board-card__title" title={title}>
            {title}
          </span>
        </div>
        {hasChips ? (
          <div className="vps-board-card__chips">
            {blockedReason ? (
              <span className="vps-board-chip" data-tone="blocked">
                <Icon icon={Ban} size="sm" color="inherit" />
                <span className="vps-board-chip__text">Blocked: {blockedReason}</span>
              </span>
            ) : null}
            {priority ? (
              <span className="vps-board-chip" data-icon-only="">
                <PriorityIcon priority={priority} size="sm" />
              </span>
            ) : null}
            {isSet(dueDate) ? (
              isClosed(status) ? (
                <span className="vps-board-chip">
                  <Icon icon={Calendar} size="sm" color="inherit" />
                  {parseBusinessDate(dueDate) === null ? (
                    noDateText
                  ) : (
                    <time dateTime={dueDate}>
                      {formatChipDate(dueDate, today, locale)}
                    </time>
                  )}
                </span>
              ) : (
                <DateChip date={dueDate} />
              )
            ) : null}
            {subtasks ? (
              <span className="vps-board-chip">
                <Icon icon={SquareCheck} size="sm" color="inherit" />
                {subtasks.done}/{subtasks.total}
              </span>
            ) : null}
            {estimateMinutes !== undefined ? (
              <span className="vps-board-chip">
                <Icon icon={Timer} size="sm" color="inherit" />
                {formatDuration(estimateMinutes)}
              </span>
            ) : null}
            {labels?.map((label) => (
              <LabelChip key={label.name} color={label.color}>
                {label.name}
              </LabelChip>
            ))}
          </div>
        ) : null}
        {isSet(createdOn) ? (
          <div className="vps-board-card__created">
            {parseBusinessDate(createdOn) === null ? (
              noDateText
            ) : (
              <>
                Created{" "}
                <time dateTime={createdOn}>
                  {formatChipDate(createdOn, today, locale)}
                </time>
              </>
            )}
          </div>
        ) : null}
        <span id={descriptionId} className="vps-board-card__description">
          {boardCardDescription(props, { today, locale })}
        </span>
      </div>
    </GridListItem>
  );
}
