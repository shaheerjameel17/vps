// List and List row (Linear ENG-006 §5, §6, §8, §13.4, §14, §15, §16 item 1; ADR-013; PLT-69).
// The list is a React Aria GridList: role="grid", rows with roving focus, arrow keys, Home and
// End, and a selection model with Space and Shift+click. The row is a GridListItem
// with four slots (leading, title, meta, trailing) and the look is ours.
//
// Two states are different things and the row keeps them apart:
//  * checked is the *selection*: GridList's selection model, aria-selected on the row, a
//    checkbox, bulk actions. It is shown by a tick as well as a fill (§8).
//  * current is the row whose object is open in the peek or the page next to the list. It is
//    not selection: nothing is chosen, and more than one row can be checked while one is
//    current. It is aria-current="true" on the row, and a neutral fill with no visible
//    outline (PLT-28, §22.1).
import { useRef, type ReactNode } from "react";
import {
  CheckboxButton,
  CheckboxField,
  GridList,
  GridListItem,
} from "react-aria-components";
import type { Key, Selection } from "../types";
import { CheckboxMark } from "./Checkbox";
import { useRowKeys } from "./rowKeys";
import {
  ariaSelection,
  enabledKeysIn,
  keyOf,
  selectedSet,
  useAnchoredSelection,
  useFocusedRowKey,
} from "./selection";

export type ListSelectionMode = "none" | "multiple";

export interface ListProps<T extends object> {
  /** The data, when the rows are made by a function. Each needs an `id`, or give `ListRow` one. */
  items?: Iterable<T>;
  /** The keys of the checked rows, for a controlled list. */
  selectedKeys?: Selection;
  defaultSelectedKeys?: Selection;
  /** Hears the keys of every checked row; checking all of them reports each key. */
  onSelectionChange?: (keys: Set<string>) => void;
  /** Rows that cannot be checked or opened. */
  disabledKeys?: Iterable<Key>;
  /** Opens a row: runs on Enter and on a press, with the row's key. */
  onAction?: (key: Key) => void;
  /** Hears the key of the row that currently holds focus, or `null` when focus leaves. */
  onFocusedKeyChange?: (key: Key | null) => void;
  /** What to show when there are no rows. */
  renderEmptyState?: () => ReactNode;
  /** Names the list for assistive technology: "Tasks". Required. */
  "aria-label": string;
  /** `multiple` shows a checkbox on every row. It is `none` unless set. */
  selectionMode?: ListSelectionMode;
  /** `ListRow`s and `GroupBand`s, or a function that makes one from each of `items`. */
  children: ReactNode | ((item: T) => ReactNode);
}

/**
 * The list. It is as wide as its parent, and it scrolls on its own when a height is set on
 * it, which is what makes a sticky `GroupBand` stick. Arrow keys move between rows (across
 * groups) and so do J and K, Home and End go to the first and last row, Space and X toggle the checkbox, Shift+click
 * and Shift+Arrow extend the selection, and Enter runs the row's action.
 */
export function List<T extends object>({
  selectionMode = "none",
  children,
  items,
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  disabledKeys,
  onAction,
  onFocusedKeyChange,
  renderEmptyState,
  "aria-label": ariaLabel,
}: ListProps<T>) {
  const list = useRef<HTMLDivElement>(null);
  const [anchoredKeys, rememberSelection] = useAnchoredSelection(selectedKeys);
  useRowKeys(list);
  useFocusedRowKey(list, '.vps-list-row[role="row"]', onFocusedKeyChange);
  return (
    <GridList
      ref={list}
      items={items}
      aria-label={ariaLabel}
      selectedKeys={anchoredKeys}
      defaultSelectedKeys={ariaSelection(defaultSelectedKeys)}
      onSelectionChange={(keys) => {
        rememberSelection(keys);
        onSelectionChange?.(
          selectedSet(keys, () => enabledKeysIn(list.current, ".vps-list-row")),
        );
      }}
      disabledKeys={disabledKeys}
      onAction={onAction && ((key) => onAction(keyOf(key)))}
      renderEmptyState={renderEmptyState && (() => renderEmptyState())}
      className="vps-list"
      selectionMode={selectionMode}
      // Checking is by the checkbox and Space; a press on the row runs its action (open).
      selectionBehavior="toggle"
      keyboardNavigationBehavior="arrow"
      // Letters are the row keys' and the app's shortcuts (§23.2).
      disallowTypeAhead
    >
      {children}
    </GridList>
  );
}

export interface ListRowProps {
  /** The row's key. It is what `onAction`, `selectedKeys` and `disabledKeys` hold. */
  id: Key;
  /** The title. One line: a long title ends in an ellipsis, and this whole text stays in the title attribute. */
  title: string;
  /**
   * The row's accessible name. It is the title unless set. A row reads as one name, so put
   * what the glyphs and chips say in it: "Reconcile Q3 timesheets, in progress, high priority".
   */
  textValue?: string;
  /** Before the title: a status glyph, a priority icon. */
  leading?: ReactNode;
  /** After the title: label chips, a count. It gives way before the title does not. */
  meta?: ReactNode;
  /** At the end of the row: a date chip, an avatar. */
  trailing?: ReactNode;
  /** The row's object is open next to the list. Neutral fill, aria-current. */
  isCurrent?: boolean;
  isDisabled?: boolean;
  /** Runs on Enter and on a press of the row. */
  onAction?: () => void;
  /**
   * Your own content in place of the one-line leading, title, meta and trailing layout. The
   * row is then as tall as the content (never less than a one-line row), and keeps its
   * states, focus ring, current marker and checkbox. The Inbox item uses it (PLT-70).
   */
  children?: ReactNode;
}

/** Single row inside a `List`, supporting selection, status, metadata, and row actions. */
export function ListRow({
  id,
  title,
  textValue,
  leading,
  meta,
  trailing,
  isCurrent,
  isDisabled,
  onAction,
  children,
}: ListRowProps) {
  return (
    <GridListItem
      id={id}
      className="vps-list-row"
      textValue={textValue ?? title}
      isDisabled={isDisabled}
      onAction={onAction}
      data-current={isCurrent ? "" : undefined}
      data-layout={children ? "custom" : undefined}
      // GridListItem does not pass aria-current on, so it is set on the row element itself.
      ref={(row) => {
        if (!row) return;
        if (isCurrent) row.setAttribute("aria-current", "true");
        else row.removeAttribute("aria-current");
      }}
    >
      {({ selectionMode, isSelected }) => (
        <>
          {selectionMode === "none" ? null : (
            <CheckboxField
              slot="selection"
              aria-label={`Select ${title}`}
              className="vps-list-row__check"
            >
              <CheckboxButton className="vps-checkbox__button vps-list-row__check-button">
                <span className="vps-checkbox__box">
                  {isSelected ? <CheckboxMark indeterminate={false} /> : null}
                </span>
              </CheckboxButton>
            </CheckboxField>
          )}
          {children ? (
            children
          ) : (
            <>
              {leading ? <span className="vps-list-row__leading">{leading}</span> : null}
              {/* A long title is cut with an ellipsis; the whole title is in the title
              attribute and in the row's name, so nothing is lost to a screen reader. */}
              <span className="vps-list-row__title" title={title}>
                {title}
              </span>
              {meta ? <span className="vps-list-row__meta">{meta}</span> : null}
              {trailing ? (
                <span className="vps-list-row__trailing">{trailing}</span>
              ) : null}
            </>
          )}
        </>
      )}
    </GridListItem>
  );
}
