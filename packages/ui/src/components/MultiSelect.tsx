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
  Group,
  Input,
  useFilter,
} from "react-aria-components";
import { ChevronDown, Icon, X } from "../icons";
import { sizeColumnBoard } from "../tokens/generated/numbers";
import type { Key, Selection } from "../types";
import { Avatar } from "./Avatar";
import {
  ComboboxAnnouncer,
  ComboboxPopoverList,
  itemTextValue,
  type ComboboxItem,
} from "./comboboxShared";
import { Description, FieldError, Label } from "./Field";
import { useCoverableOpenState } from "./modalLayer";
import { selectedSet } from "./selection";

const narrowChipLimit = 2;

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
  maxVisibleChips,
  ...behaviour
}: MultiSelectProps) {
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  const hasExplicitOpen = isOpen !== undefined || defaultOpen !== undefined;
  const [internalKeys, setInternalKeys] = useState<Set<string>>(() =>
    resolveKeySet(defaultSelectedKeys, items),
  );
  const [internalInput, setInternalInput] = useState(defaultInputValue ?? "");
  const [isNarrow, setIsNarrow] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isControlledKeys = selectedKeys !== undefined;
  const isControlledInput = inputValue !== undefined;
  const activeKeySet = useMemo(
    () => (isControlledKeys ? resolveKeySet(selectedKeys, items) : internalKeys),
    [isControlledKeys, selectedKeys, items, internalKeys],
  );
  const selectedValue = useMemo(() => [...activeKeySet], [activeKeySet]);
  const currentInput = isControlledInput ? inputValue : internalInput;
  const { contains } = useFilter({ sensitivity: "base" });
  const visiblePool =
    currentInput && !isControlledInput
      ? items.filter((item) => contains(itemTextValue(item), currentInput))
      : items;

  useEffect(() => {
    const element = boxRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      setIsNarrow(width > 0 && width <= sizeColumnBoard);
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

  const handleInputChange = (next: string) => {
    if (!isControlledInput) setInternalInput(next);
    onInputChange?.(next);
  };

  const handleAriaSelectionChange = (next: "all" | Iterable<string | number>) => {
    commitKeys(selectedSet(next, enabledIds));
  };

  const removeKey = (key: Key) => {
    if (behaviour.isDisabled || behaviour.isReadOnly) return;
    const next = new Set(activeKeySet);
    next.delete(key);
    commitKeys(next);
    inputRef.current?.focus();
  };

  const handleClearAll = () => {
    if (behaviour.isDisabled || behaviour.isReadOnly) return;
    commitKeys(new Set());
    handleInputChange("");
    setIsExpanded(false);
    inputRef.current?.focus();
  };

  const selectedItems = items.filter((item) => activeKeySet.has(item.id));

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (behaviour.isDisabled || behaviour.isReadOnly) return;
    if (event.key === "Backspace" && currentInput === "" && selectedItems.length > 0) {
      event.preventDefault();
      const last = selectedItems[selectedItems.length - 1];
      if (last) removeKey(last.id);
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
      items={visiblePool}
      allowsEmptyCollection
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
      }}
      value={selectedValue}
      onChange={(next) => handleAriaSelectionChange(next)}
      inputValue={currentInput}
      onInputChange={handleInputChange}
    >
      <Label>{label}</Label>
      <Group ref={boxRef} className="vps-control vps-multi-select__box">
        <div className="vps-multi-select__chips">
          {visibleItems.map((item) => (
            <span
              key={item.id}
              className="vps-selection-chip vps-multi-select__chip"
              data-shape="pill"
              data-disabled={behaviour.isDisabled || undefined}
              aria-disabled={behaviour.isDisabled || undefined}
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
                className="vps-selection-chip__remove"
                aria-label={`Remove ${item.label}`}
                disabled={behaviour.isDisabled || behaviour.isReadOnly}
                onClick={() => removeKey(item.id)}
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
      </Group>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
      <ComboboxAnnouncer isPending={isPending} />
      <ComboboxPopoverList
        items={visiblePool}
        isOpen={hasExplicitOpen ? open : undefined}
        onOpenChange={hasExplicitOpen ? setOpen : undefined}
        isPending={isPending}
        loadingLabel={loadingLabel}
        renderEmptyState={renderEmptyState}
      />
    </AriaComboBox>
  );
}
