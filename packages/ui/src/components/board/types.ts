// Contexts and public prop types for Board, BoardColumn and BoardCard (PLT-36, PLT-111, A-35).
import { createContext, type ReactNode, type RefObject } from "react";
import type { Priority, TaskStatus } from "../../glyphs";
import type { BusinessDate, Key, LabelValue, Person } from "../../types";

export interface BoardContextValue {
  /** The registration key of the column whose card is the board's tab stop. */
  activeColumn: string | undefined;
  /** A column with a card that can take focus is on the board, until the returned call. */
  addColumn: (key: string, element: Element) => () => void;
  onAction?: (key: Key) => void;
  /** Set while the board's cards can move. */
  move?: BoardMove;
  /** A column's cards changed, so a card that moved may be in its new place. */
  onCardsChange: () => void;
}

/** What the board does while a card moves (boardMove.tsx). */
export interface BoardMove {
  isDragging: boolean;
  start: (key: Key, name: string) => void;
  end: () => void;
  /** Whether the card that is being moved may go to a column. */
  isAllowed: (column: string) => boolean;
  /**
   * `keys` are the column's cards before the move, from top to bottom. `gap` is where the card
   * goes among them, 0 for before the first.
   */
  drop: (
    column: string,
    columnName: string,
    gap: number,
    keys: readonly Key[],
  ) => Promise<void>;
}

export interface BoardColumnMove {
  move: BoardMove | undefined;
  column: string;
  name: string;
  root: RefObject<HTMLElement | null>;
}

export interface ColumnContextValue {
  /** Whether this column holds the board's tab stop. */
  isTabStop: boolean;
  /** Whether its cards can be moved. */
  isMovable: boolean;
  /** A card is in the column, until the returned call. */
  addCard: (key: string, isEnabled: boolean) => () => void;
}

export const BoardContext = createContext<BoardContextValue | undefined>(undefined);
export const ColumnContext = createContext<ColumnContextValue | undefined>(undefined);

export type BoardColumnSizing = "fixed" | "fluid";
export type BoardCardTitle = "clamp" | "full";

export interface BoardProps<T extends object = object> {
  /** Names the board for assistive technology: "Tasks". Required. */
  "aria-label": string;
  /** Opens a card: runs on a press and on Enter, with the card's key. */
  onAction?: (key: Key) => void;
  /** Hears the key of the card that currently holds focus, or `null` when focus leaves. */
  onFocusedKeyChange?: (key: Key | null) => void;
  /**
   * Lets people move cards, by pointer or by keyboard, between columns and within one. It
   * hears the card, the `id` of the column it goes to (its status, unless set) and its place
   * there, counted from 0 without the card itself. The app applies the move by changing its
   * data. Return `false`, or a promise of it, to refuse: the card stays where it was.
   */
  onMove?: (cardKey: Key, toColumn: string, index: number) => unknown;
  /** Whether a card may go to a column. A column that says no is not offered. */
  canMove?: (cardKey: Key, toColumn: string) => boolean;
  /**
   * `fixed`: every column keeps its width and the board scrolls sideways. `fluid`: the
   * columns share the board's width in equal parts, down to three quarters of the fixed
   * width, and only then does the board scroll.
   */
  columnSizing?: BoardColumnSizing;
  /** `clamp` cuts a card's title after two lines; `full` shows all of it. */
  cardTitle?: BoardCardTitle;
  /** The data, when the columns are made by a function. Each needs an `id`. */
  items?: Iterable<T>;
  /** `BoardColumn`s, or a function that makes one from each of `items`. */
  children: ReactNode | ((item: T) => ReactNode);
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

export interface BoardCardProps {
  /** The card's key: what `onAction` receives. */
  id: Key;
  /** The task's key as people say it: "NWH-131". */
  taskKey: string;
  /**
   * The title. Two lines, then an ellipsis, unless the board's `cardTitle` is `full`; the
   * whole text is always in the card's name.
   */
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
