// Coordinates a collection (List, GroupedList, Table or Board) with a non-modal PeekPanel
// (Linear ENG-006 §7, §19.7, §20.3; PRD-008 §4, §5; PLT-106). Moves list focus with J/K
// steps when focus is in the list, updates the peek on arrow-key row focus changes, and
// returns focus to the currently peeked row on close.
import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import type { Key } from "../types";

export interface UsePeekListOptions<K extends Key = Key> {
  /** Ordered keys of the items in the collection. */
  keys: readonly K[];
  /** Key of the currently peeked item, or `null` when the peek is closed. */
  currentKey: K | null;
  /** Updates the currently peeked item. */
  onCurrentKeyChange: (key: K | null) => void;
}

export interface UsePeekListResult {
  /** Attach to the element wrapping the List, GroupedList, Table or Board. */
  listRef: RefObject<HTMLDivElement | null>;
  /** Pass to the collection's `onAction`. */
  onAction: (key: Key) => void;
  /** Pass to the collection's `onFocusedKeyChange` so arrow keys update the peek. */
  onFocusedKeyChange: (key: Key | null) => void;
  /** Pass to `PeekPanel`'s `onPrevious`. */
  onPrevious: () => void;
  /** Pass to `PeekPanel`'s `onNext`. */
  onNext: () => void;
  /** Pass to `PeekPanel`'s `isPreviousDisabled`. */
  isPreviousDisabled: boolean;
  /** Pass to `PeekPanel`'s `isNextDisabled`. */
  isNextDisabled: boolean;
  /** Pass to `PeekPanel`'s `returnFocus`. */
  returnFocus: () => HTMLElement | null;
}

function findRowByKey(container: Element | null, key: Key | null): HTMLElement | null {
  if (!container || key === null) return null;
  for (const row of container.querySelectorAll<HTMLElement>('[role="row"][data-key]')) {
    if (row.getAttribute("data-key") === key) return row;
  }
  return null;
}

/**
 * Wires a `List`, `GroupedList`, `Table` or `Board` to `PeekPanel` so J/K steps follow
 * focus in the list, arrow-key row focus updates the peek, and Escape returns focus to the
 * currently peeked row.
 */
export function usePeekList<K extends Key = Key>({
  keys,
  currentKey,
  onCurrentKeyChange,
}: UsePeekListOptions<K>): UsePeekListResult {
  const listRef = useRef<HTMLDivElement>(null);
  const pendingFocusKey = useRef<K | null>(null);

  const currentIndex = currentKey === null ? -1 : keys.indexOf(currentKey);
  const isPreviousDisabled = currentIndex <= 0;
  const isNextDisabled = currentIndex === -1 || currentIndex >= keys.length - 1;

  useLayoutEffect(() => {
    if (currentKey === null || pendingFocusKey.current !== currentKey) return;
    pendingFocusKey.current = null;
    findRowByKey(listRef.current, currentKey)?.focus();
  }, [currentKey]);

  const stepTo = useCallback(
    (delta: -1 | 1) => {
      if (currentIndex === -1) return;
      const nextKey = keys[currentIndex + delta];
      if (nextKey === undefined) return;
      const active = document.activeElement;
      if (active && listRef.current?.contains(active)) {
        pendingFocusKey.current = nextKey;
      }
      onCurrentKeyChange(nextKey);
    },
    [currentIndex, keys, onCurrentKeyChange],
  );

  const onPrevious = useCallback(() => stepTo(-1), [stepTo]);
  const onNext = useCallback(() => stepTo(1), [stepTo]);

  const onAction = useCallback(
    (key: Key) => {
      if (keys.includes(key as K)) onCurrentKeyChange(key as K);
    },
    [keys, onCurrentKeyChange],
  );

  const onFocusedKeyChange = useCallback(
    (key: Key | null) => {
      if (currentKey === null || key === null || key === currentKey) return;
      if (keys.includes(key as K)) onCurrentKeyChange(key as K);
    },
    [currentKey, keys, onCurrentKeyChange],
  );

  const returnFocus = useCallback(
    () => findRowByKey(listRef.current, currentKey),
    [currentKey],
  );

  return {
    listRef,
    onAction,
    onFocusedKeyChange,
    onPrevious,
    onNext,
    isPreviousDisabled,
    isNextDisabled,
    returnFocus,
  };
}
