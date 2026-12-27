// Board, Board column and Board card (Linear ENG-006 §6, §8, §14.2, §16 items 1, 5 and 9;
// ADR-013; PLT-36, PLT-77, PLT-111, A-35). Shell composing the board/ modules.
import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { useLocale } from "react-aria-components";
import type { Key } from "../types";
import { Announcement } from "./Announcement";
import { useBoardMove } from "./board/boardMove";
import {
  firstInDocument,
  itemKey,
  nearestCard,
  useRegistry,
} from "./board/boardRegistry";
import { BoardContext, type BoardProps } from "./board/types";
import { handleRowKeys } from "./rowKeys";
import { rowKeyFromTarget } from "./selection";

export { BoardCard } from "./board/BoardCard";
export { BoardColumn } from "./board/BoardColumn";
export { boardCardDescription, boardColumnName } from "./board/boardText";
export type {
  BoardCardProps,
  BoardCardTitle,
  BoardColumnProps,
  BoardColumnSizing,
  BoardProps,
} from "./board/types";

/**
 * Columns side by side, scrolling sideways when they do not fit. Up and Down, or K and J, move between the
 * cards of a column, Home and End go to its first and last card, Left and Right move to the
 * nearest card in the next column that has one, and the cards are one tab stop.
 */
export function Board<T extends object>({
  "aria-label": label,
  onAction,
  onFocusedKeyChange,
  onMove,
  canMove,
  columnSizing = "fixed",
  cardTitle = "clamp",
  items,
  children,
}: BoardProps<T>) {
  // The columns with a card that can take focus, by their registration key.
  const [occupied, addColumn] = useRegistry<Element>();
  const [focusedColumn, setFocusedColumn] = useState<string>();
  const [firstColumn, setFirstColumn] = useState<string>();
  const lastFocusedKey = useRef<Key | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { move, said, follow, release } = useBoardMove(root, { onMove, canMove });
  const { direction } = useLocale();
  // After every render, as columns can change places without joining or leaving.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- intentionally re-measure DOM order after every render so in-place column reordering updates the tab stop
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
    release();
    // Not from an open menu: its events come up through React, but it is not in the board.
    if (event.currentTarget.contains(event.target as Node)) handleRowKeys(event);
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
    // After the event: a column that is still taking focus would take it back, forever.
    queueMicrotask(follow);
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
    <BoardContext
      value={{ activeColumn, addColumn, onAction, move, onCardsChange: follow }}
    >
      <div
        ref={root}
        className="vps-board"
        role="group"
        aria-label={label}
        data-column-sizing={columnSizing}
        data-card-title={cardTitle}
        data-moving={move?.isDragging || undefined}
        onPointerDownCapture={release}
        onKeyDownCapture={onKeyDownCapture}
        onFocusCapture={onFocusCapture}
        onBlurCapture={onBlurCapture}
      >
        {columns}
      </div>
      {said.text ? <Announcement key={said.id} text={said.text} /> : null}
    </BoardContext>
  );
}
