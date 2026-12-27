// Moving cards on a Board (Linear ENG-006 §23.1; PLT-131), with React Aria's drag and drop: by
// pointer, by touch, and by keyboard with Alt+Enter. The app allows a move and applies it, so
// a card that the app does not move stays where it is.
import { useRef, useState, type RefObject } from "react";
import {
  DropIndicator,
  useDragAndDrop,
  type DragAndDropHooks,
  type DropTarget,
} from "react-aria-components";
import { useDraggableItem } from "react-aria/useDraggableCollection";
import { setInteractionModality } from "react-aria/useFocusVisible";
import type { Key } from "../../types";
import { keyOf } from "../selection";
import { cardMovedText, cardNotMovedText } from "./boardText";
import type { BoardColumnMove, BoardMove, BoardProps } from "./types";

const cardIn = (root: Element | null, key: Key) =>
  root?.querySelector<HTMLElement>(`[role="row"][data-key="${CSS.escape(key)}"]`) ?? null;

/** What the columns and cards of a board share while cards can move, or nothing. */
export function useBoardMove(
  board: RefObject<HTMLElement | null>,
  { onMove, canMove }: Pick<BoardProps, "onMove" | "canMove">,
) {
  const dragged = useRef<{ key: Key; name: string } | null>(null);
  const [isDragging, setDragging] = useState(false);
  const [said, setSaid] = useState({ id: 0, text: "" });
  // The card that focus belongs to after a drop, wherever it ends up. React Aria focuses the
  // column that was dropped on, which is wrong when the app refuses the move.
  const followed = useRef<Key | null>(null);

  const say = (text: string) => setSaid(({ id }) => ({ id: id + 1, text }));

  /** Puts focus on the followed card, unless the person has gone somewhere else. */
  const follow = () => {
    const key = followed.current;
    if (key === null || dragged.current) return;
    const active = document.activeElement;
    const isHere = !active || active === document.body || board.current?.contains(active);
    const card = cardIn(board.current, key);
    if (isHere && card && active !== card) card.focus();
  };

  const move: BoardMove | undefined = onMove && {
    isDragging,
    start: (key, name) => {
      dragged.current = { key, name };
      followed.current = key;
      // The browser takes its picture of the card before the board changes.
      requestAnimationFrame(() => setDragging(dragged.current !== null));
    },
    end: () => {
      dragged.current = null;
      setDragging(false);
    },
    isAllowed: (column) =>
      dragged.current !== null && canMove?.(dragged.current.key, column) !== false,
    drop: async (column, columnName, gap, keys) => {
      const card = dragged.current;
      if (!card) return;
      const rest = keys.filter((key) => key !== card.key);
      const from = keys.indexOf(card.key);
      const index = from >= 0 && from < gap ? gap - 1 : gap;
      if (index === from) return;
      let isMoved = false;
      try {
        isMoved = (await onMove(card.key, column, index)) !== false;
      } finally {
        say(
          isMoved
            ? cardMovedText(card.name, columnName, index + 1, rest.length + 1)
            : cardNotMovedText(card.name),
        );
        follow();
      }
    },
  };

  return {
    move,
    said,
    follow,
    /** Focus is the person's again. */
    release: () => {
      if (!dragged.current) followed.current = null;
    },
  };
}

/** The card itself starts a keyboard drag, with Alt+Enter: Enter alone opens the card. */
const useCardDrag: DragAndDropHooks["useDraggableItem"] = (props, state) => {
  const item = useDraggableItem(
    { ...props, hasDragButton: false, hasAction: true },
    state,
  );
  // A press by a screen reader opens the card, as Enter does. The hidden button drags it. The
  // card's own description says the keys.
  const dragProps = { ...item.dragProps };
  delete dragProps.onClick;
  delete dragProps.onPointerDown;
  delete dragProps["aria-describedby"];
  const { onKeyUpCapture } = dragProps;
  dragProps.onKeyUpCapture = (event) => {
    // A key with Alt does not count as using the keyboard, except on a Mac. Without this, the
    // drag would wait for a screen reader after the mouse was used.
    if (event.altKey && event.key === "Enter") setInteractionModality("keyboard");
    onKeyUpCapture?.(event);
  };
  return { ...item, dragProps };
};

/** The drag and drop of one column's grid. */
export function useColumnMove({
  move,
  column,
  name,
  root,
}: BoardColumnMove): DragAndDropHooks | undefined {
  const keys = () =>
    [
      ...(root.current?.querySelectorAll<HTMLElement>('[role="row"][data-key]') ?? []),
    ].map((row) => row.dataset.key ?? "");
  const nameOf = (key: Key) =>
    cardIn(root.current, key)?.getAttribute("aria-label") ?? key;
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (dragged) =>
      [...dragged].map((key) => ({
        "text/plain": nameOf(keyOf(key)),
      })),
    getAllowedDropOperations: () => ["move"],
    onDragStart: ({ keys: [key] }) => {
      if (key === undefined) return;
      const id = keyOf(key);
      move?.start(id, nameOf(id));
    },
    onDragEnd: () => move?.end(),
    getDropOperation: (target: DropTarget) => {
      if (!move?.isAllowed(column)) return "cancel";
      // Between cards, or anywhere in a column that has none.
      const isPlace =
        target.type === "item" ? target.dropPosition !== "on" : keys().length === 0;
      return isPlace ? "move" : "cancel";
    },
    onDrop: ({ target }) => {
      const cards = keys();
      const gap =
        target.type === "item"
          ? cards.indexOf(keyOf(target.key)) + (target.dropPosition === "after" ? 1 : 0)
          : cards.length;
      void move?.drop(column, name, gap, cards);
    },
    renderDropIndicator: (target) => (
      <DropIndicator target={target} className="vps-board-column__drop" />
    ),
  });
  return move ? { ...dragAndDropHooks, useDraggableItem: useCardDrag } : undefined;
}
