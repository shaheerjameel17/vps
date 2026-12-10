// How our selection types meet React Aria's (Linear ENG-006 §19.7; PLT-84). React Aria's keys
// may be numbers and its selection may be "all"; the public API has string keys and reports a
// Set<string>. The signatures here are structural, so no React Aria type reaches a declaration.
import type { Key, Selection } from "../types";

/** A key from React Aria, as ours. */
export const keyOf = (key: string | number): Key => String(key);

/** A key from React Aria that may be null, as ours. */
export const keyOrNull = (key: string | number | null): Key | null =>
  key === null ? null : String(key);

/** Our selection, or any keys, as React Aria takes them: a Set, or "all". */
export function ariaSelection(
  keys: Selection | Iterable<Key> | undefined,
): "all" | Set<Key> | undefined {
  if (keys === undefined) return undefined;
  if (typeof keys === "string") return "all";
  return keys instanceof Set ? keys : new Set(keys);
}

/**
 * The keys of the items under `root` that match `selector` and can be chosen, in order. React
 * Aria writes each item's key in `data-key`, and `data-disabled` on the ones that are off.
 */
export function enabledKeysIn(root: Element | null, selector: string): Key[] {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>(selector)]
    .filter((item) => !item.hasAttribute("data-disabled"))
    .map((item) => item.dataset["key"])
    .filter((key): key is string => key !== undefined);
}

/**
 * A selection React Aria reports, as a Set of our keys. React Aria reports "all" when every
 * item is chosen at once (Mod+A, a select-all box); `all` gives those items' keys.
 */
export function selectedSet(
  selection: "all" | Iterable<string | number>,
  all: () => Iterable<Key>,
): Set<Key> {
  return selection === "all" ? new Set(all()) : new Set([...selection].map(keyOf));
}

/** The first key of a single selection React Aria reports as a Set, or null. */
export function firstKey(selection: "all" | Iterable<string | number>): Key | null {
  if (selection === "all") return null;
  const [first] = selection;
  return first === undefined ? null : keyOf(first);
}
