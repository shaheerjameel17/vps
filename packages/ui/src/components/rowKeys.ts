// The letter keys of every collection of rows (Linear ENG-006 §23.2; PLT-132): J and K move
// like Arrow Down and Up, and X toggles the row's selection where selection is on. They are
// passed on as the arrow keys and Space, so each collection keeps one set of movement rules.
import { useEffect, type RefObject } from "react";

/** The keys, as Keycap and Tooltip write them. */
export const rowKeys = { next: "J", previous: "K", toggle: "X" } as const;

const textEntry = [
  "input:not([type='checkbox'], [type='radio'], [type='button'], [type='submit'])",
  "textarea",
  "select",
  "[contenteditable]:not([contenteditable='false'])",
  // A date segment, and a closed Select, take letters too.
  "[role='textbox'], [role='searchbox'], [role='combobox'], [role='spinbutton']",
  "[aria-haspopup='listbox']",
].join(", ");

/** Whether letters typed at the element belong to it: a text field, a Select, a date. */
export const isTyping = (target: Element): boolean => target.closest(textEntry) !== null;

/**
 * A row's text, kept from type-ahead for a React Aria collection that cannot turn it off
 * (Table). Type-ahead matches from the first character, and no key types a word joiner. It
 * has no width and no sound, so the text still reads the same in an announcement.
 */
export const withoutTypeAhead = (text: string): string => `\u2060${text}`;

/** What the handler reads of a key event, so React's and the browser's both fit. */
interface RowKeyEvent {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  defaultPrevented: boolean;
  target: EventTarget | null;
  preventDefault: () => void;
  stopPropagation: () => void;
}

function press(target: Element, key: string, type: "keydown" | "keyup" = "keydown") {
  target.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
}

/** Space on the row the target is in. False when the row cannot be chosen. */
function toggleRow(target: Element): boolean {
  const row = target.closest("[role='row'][aria-selected]");
  if (!row) return false;
  press(row, " ");
  press(row, " ", "keyup");
  return true;
}

/**
 * Handles J, K and X in the capture phase. A key it does not use goes on untouched, so an
 * app's own shortcut can act on the focused row. `toggle` says whether it took X.
 */
export function handleRowKeys(
  event: RowKeyEvent,
  toggle: (target: Element) => boolean = toggleRow,
): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const { target } = event;
  if (event.defaultPrevented || !(target instanceof Element) || isTyping(target)) return;
  const key = event.key.toUpperCase();
  if (key === rowKeys.next) press(target, "ArrowDown");
  else if (key === rowKeys.previous) press(target, "ArrowUp");
  else if (key !== rowKeys.toggle || event.repeat || !toggle(target)) return;
  event.preventDefault();
  event.stopPropagation();
}

/** `handleRowKeys` on a collection whose element React Aria draws. */
export function useRowKeys(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    const onKeyDown = (event: KeyboardEvent) => handleRowKeys(event);
    element?.addEventListener("keydown", onKeyDown, true);
    return () => element?.removeEventListener("keydown", onKeyDown, true);
  }, [ref]);
}
