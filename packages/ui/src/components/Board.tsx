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
// Drag and drop is not part of this component.
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useId,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Button as AriaButton,
  GridList,
  GridListItem,
  useLocale,
  type Key,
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
import { Avatar } from "./Avatar";
import "./Board.css";
import { IconButton } from "./Button";
import {
  currentDate,
  DateChip,
  dateChipName,
  dateChipTone,
  formatChipDate,
  type BusinessDate,
} from "./DateChip";
import { LabelChip, type LabelChipColor } from "./LabelChip";
import { MenuTrigger } from "./Menu";

/** What identifies a card: the `id` of a `BoardCard`. */
export type BoardKey = Key;

interface BoardContextValue {
  /** The column whose card is the board's tab stop. */
  activeColumn: string | undefined;
  onAction?: (id: BoardKey) => void;
}

const BoardContext = createContext<BoardContextValue | undefined>(undefined);
/** Whether the column a card is in holds the tab stop. */
const TabStopContext = createContext(true);

const cardSelector = '[role="row"]:not([data-disabled])';

function columnIdOf({ id, status }: Pick<BoardColumnProps, "id" | "status">): string {
  return id ?? status;
}

/** The columns that have a card that can take focus, in order. */
function columnsWithCards(children: ReactNode): string[] {
  return Children.toArray(children)
    .filter((child): child is ReactElement<BoardColumnProps> => isValidElement(child))
    .filter((column) =>
      Children.toArray(column.props.children).some(
        (card) => isValidElement<BoardCardProps>(card) && !card.props.isDisabled,
      ),
    )
    .map((column) => columnIdOf(column.props));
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

export interface BoardProps {
  /** Names the board for assistive technology: "Tasks". Required. */
  "aria-label": string;
  /** Opens a card: runs on a press and on Enter. */
  onAction?: (id: BoardKey) => void;
  /** `BoardColumn`s, as direct children. */
  children: ReactNode;
}

/**
 * Columns side by side, scrolling sideways when they do not fit. Up and Down move between the
 * cards of a column, Home and End go to its first and last card, Left and Right move to the
 * nearest card in the next column that has one, and the cards are one tab stop.
 */
export function Board({ "aria-label": label, onAction, children }: BoardProps) {
  const [focusedColumn, setFocusedColumn] = useState<string>();
  const { direction } = useLocale();
  const occupied = columnsWithCards(children);
  const activeColumn =
    focusedColumn !== undefined && occupied.includes(focusedColumn)
      ? focusedColumn
      : occupied[0];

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
    if (target.getAttribute("role") !== "row") return;
    const column = target.closest<HTMLElement>("[data-board-column]");
    if (column) setFocusedColumn(column.dataset["boardColumn"]);
  };

  return (
    <BoardContext value={{ activeColumn, onAction }}>
      <div
        className="vps-board"
        role="group"
        aria-label={label}
        onKeyDownCapture={onKeyDownCapture}
        onFocusCapture={onFocusCapture}
      >
        {children}
      </div>
    </BoardContext>
  );
}

export interface BoardColumnProps {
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
  /** Hears the chosen menu item by its id. */
  onMenuAction?: (id: Key) => void;
  /** `BoardCard`s, as direct children. */
  children?: ReactNode;
}

/** "Todo, 4 tasks": the group's accessible name. */
export function boardColumnName(name: string, count: number): string {
  return `${name}, ${count} ${count === 1 ? "task" : "tasks"}`;
}

export function BoardColumn({
  status,
  name = taskStatusLabels[status],
  id,
  onAdd,
  menu,
  onMenuAction,
  children,
}: BoardColumnProps) {
  const board = useContext(BoardContext);
  const columnId = columnIdOf({ id, status });
  const count = Children.toArray(children).length;
  const isTabStop = board === undefined || board.activeColumn === columnId;
  return (
    <div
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
        {count > 0 ? (
          <TabStopContext value={isTabStop}>
            <GridList
              aria-label={`${name} tasks`}
              className="vps-board-column__cards"
              selectionMode="none"
              keyboardNavigationBehavior="arrow"
              onAction={board?.onAction}
              render={(props) => (
                <div {...props} tabIndex={isTabStop ? props.tabIndex : -1} />
              )}
            >
              {children}
            </GridList>
          </TabStopContext>
        ) : onAdd ? (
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
  id: BoardKey;
  /** The task's key as people say it: "NWH-131". */
  taskKey: string;
  /** The title. Two lines, then an ellipsis; the whole text stays in the card's name. */
  title: string;
  status: TaskStatus;
  /** Who the task is assigned to. Left out, no avatar shows. */
  assignee?: { name: string; src?: string };
  priority?: Priority;
  /** The due date as `YYYY-MM-DD`. A done or cancelled task's date has no urgency tone. */
  dueDate?: BusinessDate;
  /** Today as `YYYY-MM-DD`. Defaults to the current date; tests and docs pass it. */
  today?: BusinessDate;
  locale?: string;
  subtasks?: { done: number; total: number };
  /** The estimate in whole minutes (DOM-008). */
  estimateMinutes?: number;
  labels?: readonly { name: string; color?: LabelChipColor }[];
  /** Why the task is blocked. Setting it shows the blocked chip (ENG-006 §6). */
  blockedReason?: string;
  /** The day the task was created, as `YYYY-MM-DD`. */
  createdOn?: BusinessDate;
  /** The card's task is open next to the board. Neutral fill and stroke, aria-current. */
  isCurrent?: boolean;
  isDisabled?: boolean;
  /** Runs on a press and on Enter, as well as the board's `onAction`. */
  onAction?: () => void;
}

/** "45m", "6h" or "1h 30m". */
export function formatEstimate(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

const isClosed = (status: TaskStatus) => status === "done" || status === "cancelled";

/**
 * What the card shows besides its key and title, in words. It is the row's description, so
 * the name stays short and nothing drawn is lost to a screen reader.
 */
export function boardCardDescription({
  status,
  assignee,
  priority,
  dueDate,
  today = currentDate(),
  locale,
  subtasks,
  estimateMinutes,
  labels,
  blockedReason,
  createdOn,
}: Omit<BoardCardProps, "id" | "taskKey" | "title">): string {
  const due =
    dueDate &&
    dateChipName(
      formatChipDate(dueDate, today, locale),
      isClosed(status) ? "default" : dateChipTone(dueDate, today),
    );
  return [
    taskStatusLabels[status],
    assignee && `Assigned to ${assignee.name}`,
    blockedReason && `Blocked: ${blockedReason}`,
    priority && `Priority: ${priorityLabels[priority]}`,
    due,
    subtasks && `${subtasks.done} of ${subtasks.total} sub-tasks done`,
    estimateMinutes !== undefined && `Estimate ${formatEstimate(estimateMinutes)}`,
    labels?.length && `Labels: ${labels.map((label) => label.name).join(", ")}`,
    createdOn && `Created ${formatChipDate(createdOn, today, locale)}`,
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
    today = currentDate(),
    locale,
    subtasks,
    estimateMinutes,
    labels,
    blockedReason,
    createdOn,
    isCurrent,
    isDisabled,
    onAction,
  } = props;
  const isTabStop = useContext(TabStopContext);
  const descriptionId = useId();
  const hasChips = Boolean(
    blockedReason ||
    priority ||
    dueDate ||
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
          {assignee ? <Avatar name={assignee.name} src={assignee.src} /> : null}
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
            {dueDate ? (
              isClosed(status) ? (
                <span className="vps-board-chip">
                  <Icon icon={Calendar} size="sm" color="inherit" />
                  <time dateTime={dueDate}>{formatChipDate(dueDate, today, locale)}</time>
                </span>
              ) : (
                <DateChip date={dueDate} today={today} locale={locale} />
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
                {formatEstimate(estimateMinutes)}
              </span>
            ) : null}
            {labels?.map((label) => (
              <LabelChip key={label.name} color={label.color}>
                {label.name}
              </LabelChip>
            ))}
          </div>
        ) : null}
        {createdOn ? (
          <div className="vps-board-card__created">
            Created{" "}
            <time dateTime={createdOn}>{formatChipDate(createdOn, today, locale)}</time>
          </div>
        ) : null}
        <span id={descriptionId} className="vps-board-card__description">
          {boardCardDescription(props)}
        </span>
      </div>
    </GridListItem>
  );
}
