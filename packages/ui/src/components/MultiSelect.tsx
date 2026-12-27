// Multi-select with chips (Linear ENG-006 §6, §14.1, §14.3, §19.2, §19.4, §19.5, §19.7;
// ADR-013; PLT-98). Built on React Aria Components' ComboBox (selectionMode="multiple"):
// focus stays in the input while arrowing, selected items render as removable
// SelectionChips, Backspace on an empty input removes the last chip, and narrow widths
// collapse excess chips into a "+N" chip.
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Button as AriaButton,
  ComboBox as AriaComboBox,
  Input,
  useFilter,
  useLocale,
} from "react-aria-components";
import { ChevronDown, Icon, X } from "../icons";
import type { Key, Selection } from "../types";
import { Announcement } from "./Announcement";
import { Avatar } from "./Avatar";
import {
  ComboboxAnnouncer,
  ComboboxFirstMatch,
  ComboboxPopoverList,
  itemTextValue,
  type ComboboxItem,
} from "./comboboxShared";
import { FieldBox } from "./internal/FieldBox";
import { FieldShell } from "./internal/FieldShell";
import { multiSelectNarrowWidth } from "./breakpoints";
import { useControlledState } from "./internal/useControlledState";
import { useCoverableOpenState } from "./modalLayer";
import { selectedSet } from "./selection";

const narrowChipLimit = 2;
const focusableInOrder = 0;
const focusableByScript = -1;

export interface MultiSelectProps {
  label: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  placeholder?: string;
  items: readonly ComboboxItem[];
  selectedKeys?: Selection;
  defaultSelectedKeys?: Selection;
  onSelectionChange?: (keys: Set<string>) => void;
  inputValue?: string;
  defaultInputValue?: string;
  onInputChange?: (value: string) => void;
  /** Shows a loading state inside the popover without doing any network I/O. */
  isPending?: boolean;
  /** Thing being loaded, announced as "Loading <thing>" (e.g. "assignees", "options"). */
  loadingLabel?: string;
  renderEmptyState?: () => ReactNode;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  id?: string;
  autoFocus?: boolean;
  clearLabel?: string;
  /**
   * Resolves a selected key that is no longer in `items` (for example, in async search
   * or when `selectedKeys` is pre-populated). Falls back to an internal cache of seen items.
   */
  getItem?: (key: Key) => ComboboxItem | undefined;
  /** Maximum number of items that can be selected. */
  maxSelections?: number;
  /**
   * Maximum number of chips to show before collapsing to a `"+N"` chip. Defaults to 2
   * when the field is at most `size.column.board` (280 px) wide, and unlimited otherwise.
   */
  maxVisibleChips?: number;
}

function resolveKeySet(
  selection: Selection | undefined,
  items: readonly ComboboxItem[],
): Set<string> {
  if (selection === undefined) return new Set();
  if (selection === "all") {
    return new Set(items.filter((item) => !item.isDisabled).map((item) => item.id));
  }
  return new Set(selection);
}

function sameCachedItem(a: ComboboxItem | undefined, b: ComboboxItem): boolean {
  return (
    a !== undefined &&
    a.id === b.id &&
    a.label === b.label &&
    a.variant === b.variant &&
    a.color === b.color &&
    a.avatarSrc === b.avatarSrc &&
    a.icon === b.icon
  );
}

/** Searchable multi-selection picker displaying selected items as removable chips with roving focus. */
export function MultiSelect({
  label,
  description,
  errorMessage,
  placeholder = "Search…",
  items,
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  inputValue,
  defaultInputValue,
  onInputChange,
  isPending,
  loadingLabel,
  renderEmptyState,
  isOpen,
  defaultOpen,
  onOpenChange,
  clearLabel = "Clear all",
  getItem,
  maxSelections,
  maxVisibleChips,
  ...behaviour
}: MultiSelectProps) {
  const { direction } = useLocale();
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  const hasExplicitOpen = isOpen !== undefined || defaultOpen !== undefined;
  const [internalKeys, setInternalKeys] = useState<Set<string>>(() =>
    resolveKeySet(defaultSelectedKeys, items),
  );
  const [currentInput, handleInputChange] = useControlledState(
    inputValue,
    defaultInputValue ?? "",
    onInputChange,
  );
  const [isNarrow, setIsNarrow] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [announcements, setAnnouncements] = useState<Array<{ id: number; text: string }>>(
    [],
  );

  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chipGroupRef = useRef<HTMLDivElement>(null);
  const [seenItems, setSeenItems] = useState<Map<Key, ComboboxItem>>(() => new Map());
  const announcementIdRef = useRef(0);
  const pendingChipFocusRef = useRef<Key | "input" | null>(null);
  const [rovingChipId, setRovingChipId] = useState<Key | null>(null);

  const isControlledKeys = selectedKeys !== undefined;
  const isControlledInput = inputValue !== undefined;
  const activeKeySet = useMemo(
    () => (isControlledKeys ? resolveKeySet(selectedKeys, items) : internalKeys),
    [isControlledKeys, selectedKeys, items, internalKeys],
  );
  const selectedValue = useMemo(() => [...activeKeySet], [activeKeySet]);
  const { contains } = useFilter({ sensitivity: "base" });
  const visiblePool =
    currentInput && !isControlledInput
      ? items.filter((item) => contains(itemTextValue(item), currentInput))
      : items;

  const itemsById = useMemo(() => {
    const map = new Map<Key, ComboboxItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  // Cache seen items for selected keys in state so chips survive async search
  // narrowing safely under concurrent rendering and the React Compiler.
  let nextSeenItems: Map<Key, ComboboxItem> | null = null;
  for (const key of activeKeySet) {
    const fresh = itemsById.get(key) ?? getItem?.(key);
    if (fresh && !sameCachedItem(seenItems.get(key), fresh)) {
      nextSeenItems ??= new Map(seenItems);
      nextSeenItems.set(key, fresh);
    }
  }
  for (const key of seenItems.keys()) {
    if (!activeKeySet.has(key)) {
      nextSeenItems ??= new Map(seenItems);
      nextSeenItems.delete(key);
    }
  }
  const resolvedSeenItems = nextSeenItems ?? seenItems;
  if (nextSeenItems !== null) {
    setSeenItems(nextSeenItems);
  }

  const resolveItem = (key: Key): ComboboxItem =>
    itemsById.get(key) ??
    getItem?.(key) ??
    resolvedSeenItems.get(key) ?? { id: key, label: key };

  const selectedItems = useMemo(
    () =>
      [...activeKeySet].map(
        (key): ComboboxItem =>
          itemsById.get(key) ??
          getItem?.(key) ??
          resolvedSeenItems.get(key) ?? { id: key, label: key },
      ),
    [activeKeySet, itemsById, getItem, resolvedSeenItems],
  );

  const atMaxSelections =
    maxSelections !== undefined && activeKeySet.size >= maxSelections;
  const popoverItems = useMemo(
    () =>
      atMaxSelections
        ? visiblePool.map((item) =>
            activeKeySet.has(item.id) ? item : { ...item, isDisabled: true },
          )
        : visiblePool,
    [atMaxSelections, visiblePool, activeKeySet],
  );

  const announceBatch = (texts: string[]) => {
    if (texts.length === 0) return;
    setAnnouncements(texts.map((text) => ({ id: ++announcementIdRef.current, text })));
  };

  useEffect(() => {
    const element = boxRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      setIsNarrow(width > 0 && width <= multiSelectNarrowWidth);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const enabledIds = () =>
    items.filter((item) => !item.isDisabled).map((item) => item.id);

  const commitKeys = (next: Set<string>) => {
    if (!isControlledKeys) setInternalKeys(next);
    onSelectionChange?.(next);
  };

  const handleAriaSelectionChange = (next: "all" | Iterable<string | number>) => {
    const nextSet = selectedSet(next, enabledIds);
    if (maxSelections !== undefined && nextSet.size > maxSelections) {
      return;
    }
    const added = [...nextSet].filter((key) => !activeKeySet.has(key));
    const removed = [...activeKeySet].filter((key) => !nextSet.has(key));
    const batch: string[] = [];
    const addedEntries: Array<[Key, ComboboxItem]> = [];
    for (const key of added) {
      const fresh = itemsById.get(key) ?? getItem?.(key);
      if (fresh) addedEntries.push([key, fresh]);
      const resolved = fresh ?? seenItems.get(key) ?? { id: key, label: key };
      batch.push(`${resolved.label} added, ${nextSet.size} selected`);
    }
    if (addedEntries.length > 0) {
      setSeenItems((prev) => {
        let next: Map<Key, ComboboxItem> | null = null;
        for (const [key, item] of addedEntries) {
          if (prev.get(key) !== item) {
            next ??= new Map(prev);
            next.set(key, item);
          }
        }
        return next ?? prev;
      });
    }
    for (const key of removed) {
      batch.push(`${resolveItem(key).label} removed`);
    }
    if (
      maxSelections !== undefined &&
      activeKeySet.size < maxSelections &&
      nextSet.size >= maxSelections
    ) {
      batch.push(`Maximum of ${maxSelections} selected`);
    }
    commitKeys(nextSet);
    announceBatch(batch);
  };

  const removeKeys = (keysToRemove: Set<string>, focusTarget?: Key | "input") => {
    if (behaviour.isDisabled || behaviour.isReadOnly) return;
    const next = new Set(activeKeySet);
    const batch: string[] = [];
    for (const key of keysToRemove) {
      if (next.delete(key)) {
        batch.push(`${resolveItem(key).label} removed`);
      }
    }
    if (batch.length === 0) return;
    if (focusTarget !== undefined) {
      pendingChipFocusRef.current = focusTarget;
    } else if (next.size === 0) {
      pendingChipFocusRef.current = "input";
    }
    commitKeys(next);
    announceBatch(batch);
  };

  const handleClearAll = () => {
    if (behaviour.isDisabled || behaviour.isReadOnly) return;
    commitKeys(new Set());
    handleInputChange("");
    setIsExpanded(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (behaviour.isDisabled || behaviour.isReadOnly) return;
    if (event.key === "Backspace" && currentInput === "" && selectedItems.length > 0) {
      event.preventDefault();
      const last = selectedItems[selectedItems.length - 1];
      if (last) removeKeys(new Set([last.id]));
      return;
    }
    if (event.key === "Escape" && !open && currentInput !== "") {
      event.preventDefault();
      handleInputChange("");
    }
  };

  const limit = maxVisibleChips ?? (isNarrow ? narrowChipLimit : undefined);
  const shouldCollapse =
    limit !== undefined && !isExpanded && selectedItems.length > limit;
  const visibleItems = shouldCollapse ? selectedItems.slice(0, limit) : selectedItems;
  const hiddenCount = selectedItems.length - visibleItems.length;

  const activeRovingId =
    rovingChipId !== null && visibleItems.some((item) => item.id === rovingChipId)
      ? rovingChipId
      : (visibleItems[0]?.id ?? null);

  useEffect(() => {
    const target = pendingChipFocusRef.current;
    if (!target) return;
    pendingChipFocusRef.current = null;
    if (target === "input") {
      inputRef.current?.focus();
      return;
    }
    const chipEl = chipGroupRef.current?.querySelector<HTMLElement>(
      `[data-chip-id="${CSS.escape(target)}"]`,
    );
    if (chipEl) {
      setRovingChipId(target);
      chipEl.focus();
    } else {
      inputRef.current?.focus();
    }
  }, [visibleItems]);

  const focusChipAt = (index: number) => {
    const target = visibleItems[index];
    if (!target) return;
    setRovingChipId(target.id);
    const chipEl = chipGroupRef.current?.querySelector<HTMLElement>(
      `[data-chip-id="${CSS.escape(target.id)}"]`,
    );
    chipEl?.focus();
  };

  const handleChipKeyDown = (
    event: KeyboardEvent<HTMLSpanElement>,
    item: ComboboxItem,
    index: number,
  ) => {
    if (behaviour.isDisabled) return;
    const isRtl = direction === "rtl";
    const nextKey = isRtl ? "ArrowLeft" : "ArrowRight";
    const prevKey = isRtl ? "ArrowRight" : "ArrowLeft";

    if (event.key === nextKey) {
      event.preventDefault();
      if (index + 1 < visibleItems.length) focusChipAt(index + 1);
      return;
    }
    if (event.key === prevKey) {
      event.preventDefault();
      if (index > 0) focusChipAt(index - 1);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      focusChipAt(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      focusChipAt(visibleItems.length - 1);
      return;
    }
    if ((event.key === "Backspace" || event.key === "Delete") && !behaviour.isReadOnly) {
      event.preventDefault();
      const nextFocus: Key | "input" =
        visibleItems[index + 1]?.id ?? visibleItems[index - 1]?.id ?? "input";
      removeKeys(new Set([item.id]), nextFocus);
    }
  };

  const canClear =
    !behaviour.isDisabled &&
    !behaviour.isReadOnly &&
    (selectedItems.length > 0 || currentInput.length > 0);

  return (
    <AriaComboBox<ComboboxItem, "multiple">
      {...behaviour}
      selectionMode="multiple"
      className="vps-field"
      data-kind="multi-select"
      items={popoverItems}
      allowsEmptyCollection
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
      }}
      value={selectedValue}
      onChange={(next) => handleAriaSelectionChange(next)}
      inputValue={currentInput}
      onInputChange={handleInputChange}
    >
      <FieldShell label={label} description={description} errorMessage={errorMessage}>
        <FieldBox as="group" ref={boxRef} className="vps-control vps-multi-select__box">
          <div ref={chipGroupRef} className="vps-multi-select__chips">
            {visibleItems.map((item, index) => (
              /* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- roving-tabindex chip managed by Arrow/Backspace keyboard handler inside composite input group */
              <span
                key={item.id}
                data-chip-id={item.id}
                tabIndex={
                  behaviour.isDisabled
                    ? focusableByScript
                    : item.id === activeRovingId
                      ? focusableInOrder
                      : focusableByScript
                }
                aria-label={item.label}
                className="vps-selection-chip vps-multi-select__chip"
                data-shape="pill"
                data-disabled={behaviour.isDisabled || undefined}
                aria-disabled={behaviour.isDisabled || undefined}
                onFocus={() => setRovingChipId(item.id)}
                onKeyDown={(event) => handleChipKeyDown(event, item, index)}
              >
                {item.variant === "person" ? (
                  <Avatar name={item.label} src={item.avatarSrc} size="xs" decorative />
                ) : item.variant === "project" ? (
                  <span
                    className="vps-combobox__project-mark"
                    data-color={item.color ?? "neutral"}
                    aria-hidden="true"
                  />
                ) : item.icon ? (
                  <Icon icon={item.icon} size="sm" color="inherit" />
                ) : null}
                <span className="vps-selection-chip__label">{item.label}</span>
                <button
                  type="button"
                  tabIndex={focusableByScript}
                  className="vps-selection-chip__remove"
                  aria-label={`Remove ${item.label}`}
                  disabled={behaviour.isDisabled || behaviour.isReadOnly}
                  onClick={() => {
                    const nextFocus: Key | "input" =
                      visibleItems[index + 1]?.id ??
                      visibleItems[index - 1]?.id ??
                      "input";
                    removeKeys(new Set([item.id]), nextFocus);
                  }}
                >
                  <Icon icon={X} size="sm" color="inherit" />
                </button>
              </span>
            ))}
            {hiddenCount > 0 ? (
              <button
                type="button"
                className="vps-selection-chip vps-multi-select__overflow"
                data-shape="pill"
                data-overflow="true"
                aria-label={`Show ${hiddenCount} more selected`}
                disabled={behaviour.isDisabled}
                onClick={() => setIsExpanded(true)}
              >
                +{hiddenCount}
              </button>
            ) : null}
            <Input
              ref={inputRef}
              className="vps-combobox__input vps-multi-select__input"
              placeholder={selectedItems.length === 0 ? placeholder : ""}
              onKeyDown={handleKeyDown}
            />
          </div>
          <span className="vps-combobox__actions">
            {canClear ? (
              <button
                type="button"
                className="vps-combobox__clear"
                aria-label={clearLabel}
                onClick={handleClearAll}
              >
                <Icon icon={X} size="sm" color="inherit" />
              </button>
            ) : null}
            <AriaButton className="vps-combobox__trigger" aria-label="Toggle options">
              <Icon icon={ChevronDown} size="md" color="inherit" />
            </AriaButton>
          </span>
        </FieldBox>
      </FieldShell>
      <ComboboxAnnouncer isPending={isPending} loadingLabel={loadingLabel} />
      {announcements.map((item) => (
        <Announcement key={item.id} text={item.text} />
      ))}
      <ComboboxPopoverList
        items={popoverItems}
        isOpen={hasExplicitOpen ? open : undefined}
        onOpenChange={hasExplicitOpen ? setOpen : undefined}
        isPending={isPending}
        loadingLabel={loadingLabel}
        renderEmptyState={renderEmptyState}
        hint={atMaxSelections ? `Maximum of ${maxSelections} selected` : undefined}
      />
      {isPending ? null : <ComboboxFirstMatch chosenLabel="" />}
    </AriaComboBox>
  );
}
