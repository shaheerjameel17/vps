// The types of the public API (Linear ENG-006 §19.7, ADR-013 §3.3; PLT-84). They are ours, so a
// consumer never imports from React Aria to name a prop, and the foundation can change without
// touching product code. Components map them to React Aria inside the package.
import type { LabelChipColor } from "./components/LabelChip";

/** What identifies an item in a collection: a row, a tab, a menu item, a card. Always a string. */
export type Key = string;

/**
 * A multiple selection: the chosen keys, or `"all"` for every item that can be chosen. It is
 * what `selectedKeys` takes. `onSelectionChange` always hears a `Set<string>`.
 */
export type Selection = "all" | Set<string>;

export type SortDirection = "ascending" | "descending";

/** Which column a table is sorted by, and which way. */
export interface SortDescriptor {
  column: Key;
  direction: SortDirection;
}

/**
 * Where an overlay sits beside its trigger, for Tooltip, Menu and Popover. The first word is
 * the side; the second, if any, the alignment along it. `start` and `end` follow the reading
 * direction, so a placement is right in a right-to-left language too.
 */
export type Placement =
  | "top"
  | "top start"
  | "top end"
  | "bottom"
  | "bottom start"
  | "bottom end"
  | "start"
  | "start top"
  | "start bottom"
  | "end"
  | "end top"
  | "end bottom";

/**
 * What a field's `validate` returns: an error message, several, or `true`, `null` or
 * `undefined` for a valid value.
 */
export type ValidationResult = string | string[] | true | null | undefined;

/**
 * When a field shows its errors: `native` blocks the form's submission and shows them then;
 * `aria` shows them as the value changes and never blocks.
 */
export type ValidationBehavior = "native" | "aria";

/** A person, wherever one is shown: an assignee, an actor, a member. */
export interface Person {
  /** The full name. It is the accessible name, and the initials come from it. */
  name: string;
  /** A photo. Without one, or if it fails to load, the initials show. */
  avatarSrc?: string;
}

/**
 * A label, wherever one is shown: on a card, in a table cell. (`Label` is the field label.)
 */
export interface LabelValue {
  /** The label's text, in sentence case. */
  name: string;
  /** A colour key, not a colour value. Neutral unless set. */
  color?: LabelChipColor;
}

/** The level of a component's own heading. A page keeps the only level 1. */
export type HeadingLevel = 2 | 3 | 4;

/**
 * A table column's width: pixels (a number, or its text), a percentage of the table, or a
 * share of the free room.
 */
export type ColumnSize = number | `${number}` | `${number}%` | `${number}fr`;

/**
 * What a link hands the app's router beside its `href`. React Router's `navigate` takes it as
 * it is; another router reads what it needs.
 */
export interface RouterOptions {
  /** Take the place of the current entry in the history, so Back skips it. */
  replace?: boolean;
  /** Data for the page that opens, kept out of its address. */
  state?: unknown;
}

declare const businessDate: unique symbol;

/**
 * A day on the calendar as `YYYY-MM-DD`, with no time and no zone. Made by
 * `parseBusinessDate`, so that a string is checked once, where it comes in.
 */
export type BusinessDate = string & { readonly [businessDate]: true };

/**
 * A moment: a `Date`, epoch milliseconds, or an ISO 8601 time with `Z` or an offset. For a
 * time that is only a `string`, pass `new Date(text)`.
 */
export type Instant = Date | number | `${number}-${number}-${number}T${string}`;

/** A day with a reason: a public holiday, a day of leave, or a day over capacity. */
export interface DayMark {
  date: BusinessDate;
  /** Why the day is marked: "Public holiday", "Annual leave", "10 h of 8 h". */
  label: string;
}
