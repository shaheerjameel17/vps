// Registration and cross-column keyboard focus helpers for Board (PLT-36, PLT-111, A-35).
import { useCallback, useState } from "react";

export const cardSelector = '[role="row"]:not([data-disabled])';

/** A map that a child adds itself to, and leaves when the returned call runs. */
export function useRegistry<T>() {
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
export function firstInDocument(
  elements: ReadonlyMap<string, Element>,
): string | undefined {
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
export function itemKey(item: object, index: number): string | number {
  const { key, id } = item as { key?: string | number; id?: string | number };
  return key ?? id ?? index;
}

const middle = (element: Element) => {
  const { top, height } = element.getBoundingClientRect();
  return top + height / 2;
};

/** The card in the next non-empty column, in the given direction, nearest in height. */
export function nearestCard(
  board: Element,
  from: Element,
  step: 1 | -1,
): HTMLElement | null {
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
