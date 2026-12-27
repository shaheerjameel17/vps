// List with group bands (Linear ENG-006 §13.4, §14.2, §15.3, §16.1, §16.8, §19.5, §19.7;
// ADR-013; PLT-51, PLT-69). Assembles List, GroupBand, ListRow, the inset bulk action bar,
// keyboard traversal across both bands and rows, and polite selection announcements via the
// persistent announcer.
//
// Row press/Enter and checkbox/Space follow the PLT-69 decision (React Aria GridList toggle
// selection behaviour stays; PLT-72 tracks any future change).
import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Toolbar } from "react-aria-components";
import { X } from "../icons";
import type { Key, Selection } from "../types";
import { Announcement } from "./Announcement";
import { Button } from "./Button";
import { useControlledState } from "./internal/useControlledState";
import { List, ListRow, type ListRowProps, type ListSelectionMode } from "./List";
import { enabledKeysIn } from "./selection";

function toKeySet(selection: Selection | undefined): Set<string> {
  if (!selection || selection === "all") return new Set();
  return new Set(selection);
}

/** The keys of the rows that can be checked, those in a collapsed group included. */
function selectableKeys(children: ReactNode, disabled: Set<string>): Key[] {
  const keys: Key[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) continue;
    if (child.type === ListRow) {
      const props = child.props as Partial<ListRowProps>;
      const id = props.id !== undefined ? String(props.id) : "";
      if (!props.isDisabled && (!id || !disabled.has(id))) {
        keys.push(id);
      }
      continue;
    }
    const nested = (child.props as { children?: ReactNode } | null)?.children;
    if (nested !== undefined) {
      keys.push(...selectableKeys(nested, disabled));
    }
  }
  return keys;
}

function defaultFormatSelectedCount(count: number): string {
  return `${count} selected`;
}

function defaultFormatSelectionAnnouncement(count: number): string {
  if (count === 0) return "Selection cleared";
  if (count === 1) return "1 item selected";
  return `${count} items selected`;
}

export interface GroupedListProps {
  /** Names the list for assistive technology: "Tasks". Required. */
  "aria-label": string;
  /** `multiple` (default) shows checkboxes and enables the bulk bar; `none` hides them. */
  selectionMode?: ListSelectionMode;
  /** Controlled keys of the checked rows (§19.7). */
  selectedKeys?: Selection;
  /** Uncontrolled initial checked rows. */
  defaultSelectedKeys?: Selection;
  /** Hears the keys of every checked row (§19.7). */
  onSelectionChange?: (keys: Set<string>) => void;
  /** Rows that cannot be checked or opened. */
  disabledKeys?: Iterable<Key>;
  /** Opens a row on Enter or press (§19.7). */
  onAction?: (key: Key) => void;
  /** Hears the key of the row that currently holds focus, or `null` when focus leaves. */
  onFocusedKeyChange?: (key: Key | null) => void;
  /** What to show when the list has no rows. */
  renderEmptyState?: () => ReactNode;
  /**
   * Actions rendered inside the bulk bar when one or more rows are checked.
   * **Buttons and menu triggers only.** React Aria `Toolbar` captures Left/Right arrow keys
   * for roving focus, so text inputs and comboboxes belong outside the bulk bar
   * (ENG-006 §20.2, §20.3; A-36).
   */
  bulkActions?: ReactNode;
  /** Accessible name of the bulk action bar (`role="toolbar"`). */
  bulkBarLabel?: string;
  /** Visible label of the Clear button inside the bulk bar. */
  clearSelectionLabel?: string;
  /** Formats the visible selected count inside the bulk bar. */
  formatSelectedCount?: (count: number) => string;
  /** Formats the polite live-region announcement when the selection changes. */
  formatSelectionAnnouncement?: (count: number) => string;
  /** `GroupBand`s holding `ListRow`s. */
  children: ReactNode;
}

/** Grouped list view with collapsible bands, row selection, and a bulk-action toolbar. */
export function GroupedList({
  "aria-label": ariaLabel,
  selectionMode = "multiple",
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  disabledKeys,
  onAction,
  onFocusedKeyChange,
  renderEmptyState,
  bulkActions,
  bulkBarLabel = "Bulk actions",
  clearSelectionLabel = "Clear",
  formatSelectedCount = defaultFormatSelectedCount,
  formatSelectionAnnouncement = defaultFormatSelectionAnnouncement,
  children,
}: GroupedListProps) {
  const [effectiveKeys, setEffectiveKeys] = useControlledState<Selection>(
    selectedKeys,
    () => defaultSelectedKeys ?? new Set<string>(),
    onSelectionChange as ((value: Selection) => void) | undefined,
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const disabledSet = new Set(disabledKeys ? [...disabledKeys].map(String) : []);
  const selectedCount =
    effectiveKeys === "all"
      ? selectableKeys(children, disabledSet).length
      : toKeySet(effectiveKeys).size;

  const prevCountRef = useRef<number>(selectedCount);
  const lastFocusedKeyRef = useRef<Key | null>(null);
  const restoreFocusRef = useRef(false);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (selectedCount === prevCountRef.current) return;
    prevCountRef.current = selectedCount;
    setAnnouncement(formatSelectionAnnouncement(selectedCount));
  }, [selectedCount, formatSelectionAnnouncement]);

  const handleSelectionChange = (next: Set<string>) => {
    // The list knows only the rows it shows. Unchecking one of "all" leaves the rows of a
    // collapsed group checked, as the count says (A-37).
    if (effectiveKeys === "all" && next.size > 0) {
      const shown = new Set(enabledKeysIn(containerRef.current, ".vps-list-row"));
      for (const key of selectableKeys(children, disabledSet)) {
        if (key && !shown.has(key)) next.add(key);
      }
    }
    setEffectiveKeys(next);
  };

  const handleFocusedKeyChange = (key: Key | null) => {
    if (key !== null) {
      lastFocusedKeyRef.current = key;
    }
    onFocusedKeyChange?.(key);
  };

  const handleClear = () => {
    restoreFocusRef.current = true;
    setEffectiveKeys(new Set<string>());
  };

  // Traverse both GroupBand headers and enabled ListRows with ArrowUp, ArrowDown, Home, End.
  // Shift+Arrow stays untouched so GridList's range selection continues to work.
  const handleKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const container = containerRef.current;
    if (!target || !container) return;
    if (
      !target.classList.contains("vps-group-band") &&
      !target.classList.contains("vps-list-row")
    ) {
      return;
    }
    const stops = [
      ...container.querySelectorAll<HTMLElement>(
        ".vps-group-band, .vps-list-row:not([data-disabled])",
      ),
    ];
    const index = stops.indexOf(target);
    if (index === -1 || stops.length === 0) return;

    let nextIndex = index;
    if (event.key === "ArrowDown") {
      nextIndex = Math.min(stops.length - 1, index + 1);
    } else if (event.key === "ArrowUp") {
      nextIndex = Math.max(0, index - 1);
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = stops.length - 1;
    }
    const nextStop = stops[nextIndex];
    if (nextStop && nextStop !== target) {
      event.preventDefault();
      event.stopPropagation();
      nextStop.focus();
    }
  };

  const showBulkBar = selectionMode !== "none" && selectedCount > 0;

  useEffect(() => {
    if (!restoreFocusRef.current || showBulkBar) return;
    restoreFocusRef.current = false;
    const container = containerRef.current;
    if (!container) return;
    const lastKey = lastFocusedKeyRef.current;
    const target =
      (lastKey !== null
        ? [...container.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]')].find(
            (row) =>
              row.getAttribute("data-key") === lastKey &&
              !row.hasAttribute("data-disabled"),
          )
        : undefined) ?? container.querySelector<HTMLElement>('[role="grid"]');
    target?.focus();
  }, [showBulkBar]);

  return (
    <div className="vps-grouped-list">
      {showBulkBar ? (
        <Toolbar aria-label={bulkBarLabel} className="vps-grouped-list__bulk-bar">
          <div className="vps-grouped-list__bulk-status">
            <span className="vps-grouped-list__bulk-count">
              {formatSelectedCount(selectedCount)}
            </span>
            <Button variant="ghost" size="sm" iconStart={X} onPress={handleClear}>
              {clearSelectionLabel}
            </Button>
          </div>
          {bulkActions ? (
            <div className="vps-grouped-list__bulk-actions">{bulkActions}</div>
          ) : null}
        </Toolbar>
      ) : null}

      <div
        ref={containerRef}
        className="vps-grouped-list__body"
        onKeyDownCapture={handleKeyDownCapture}
      >
        <List
          aria-label={ariaLabel}
          selectionMode={selectionMode}
          selectedKeys={effectiveKeys}
          onSelectionChange={handleSelectionChange}
          disabledKeys={disabledKeys}
          onAction={onAction}
          onFocusedKeyChange={handleFocusedKeyChange}
          renderEmptyState={renderEmptyState}
        >
          {children}
        </List>
      </div>

      {announcement ? <Announcement text={announcement} /> : null}
    </div>
  );
}
