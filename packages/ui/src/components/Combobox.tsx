// Combobox, single selection with search (Linear ENG-006 §6, §14.1, §14.3, §19.2, §19.5,
// §19.7; ADR-013; PLT-98). Built on React Aria Components' ComboBox: focus stays in the
// input while arrowing through the listbox, ArrowDown opens, Enter selects, first Escape
// closes, second Escape clears, and the clear button resets both query and selection.
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  Button as AriaButton,
  ComboBox as AriaComboBox,
  Group,
  Input,
} from "react-aria-components";
import { ChevronDown, Icon, X } from "../icons";
import type { Key, ValidationBehavior, ValidationResult } from "../types";
import {
  ComboboxAnnouncer,
  ComboboxPopoverList,
  type ComboboxItem,
} from "./comboboxShared";
import { Description, FieldError, Label } from "./Field";
import { useCoverableOpenState } from "./modalLayer";
import { keyOrNull } from "./selection";

export type { ComboboxItem, ComboboxItemVariant } from "./comboboxShared";

export interface ComboboxProps {
  label: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  placeholder?: string;
  items: readonly ComboboxItem[];
  selectedKey?: Key | null;
  defaultSelectedKey?: Key | null;
  onSelectionChange?: (key: Key | null) => void;
  inputValue?: string;
  defaultInputValue?: string;
  onInputChange?: (value: string) => void;
  /** Shows a loading state inside the popover without doing any network I/O. */
  isPending?: boolean;
  /** Thing being loaded, announced as "Loading <thing>" (e.g. "people", "options"). */
  loadingLabel?: string;
  renderEmptyState?: () => ReactNode;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  validate?: (key: Key | null) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  name?: string;
  id?: string;
  autoFocus?: boolean;
  clearLabel?: string;
}

export function Combobox({
  label,
  description,
  errorMessage,
  placeholder = "Search…",
  items,
  selectedKey,
  defaultSelectedKey,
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
  validate,
  clearLabel = "Clear",
  ...behaviour
}: ComboboxProps) {
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  const hasExplicitOpen = isOpen !== undefined || defaultOpen !== undefined;
  const initialLabel =
    defaultSelectedKey != null
      ? (items.find((item) => item.id === defaultSelectedKey)?.label ?? "")
      : "";
  const [internalInput, setInternalInput] = useState(defaultInputValue ?? initialLabel);
  const [internalKey, setInternalKey] = useState<Key | null>(defaultSelectedKey ?? null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isControlledInput = inputValue !== undefined;
  const isControlledKey = selectedKey !== undefined;
  const currentInput = isControlledInput ? inputValue : internalInput;
  const currentKey = isControlledKey ? selectedKey : internalKey;

  const handleInputChange = (next: string) => {
    if (!isControlledInput) setInternalInput(next);
    onInputChange?.(next);
  };

  const handleSelectionChange = (next: string | number | null) => {
    const key = keyOrNull(next);
    if (!isControlledKey) setInternalKey(key);
    onSelectionChange?.(key);
    if (isControlledInput && key !== null) {
      const matched = items.find((item) => item.id === key);
      if (matched && currentInput !== matched.label) {
        onInputChange?.(matched.label);
      }
    }
  };

  const handleClear = () => {
    handleSelectionChange(null);
    handleInputChange("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // First Escape closes the popover (React Aria); second Escape while closed clears.
    if (
      event.key === "Escape" &&
      !open &&
      !behaviour.isDisabled &&
      !behaviour.isReadOnly &&
      (currentInput !== "" || currentKey !== null)
    ) {
      event.preventDefault();
      handleClear();
    }
  };

  const canClear =
    !behaviour.isDisabled &&
    !behaviour.isReadOnly &&
    (currentInput.length > 0 || currentKey !== null);

  return (
    <AriaComboBox<ComboboxItem>
      {...behaviour}
      className="vps-field"
      data-kind="combobox"
      defaultItems={isControlledInput ? undefined : items}
      items={isControlledInput ? items : undefined}
      allowsEmptyCollection
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
      }}
      selectedKey={currentKey}
      onSelectionChange={handleSelectionChange}
      inputValue={currentInput}
      onInputChange={handleInputChange}
      validate={
        validate &&
        ((next) =>
          validate(
            keyOrNull((next as { selectedKey: string | number | null }).selectedKey),
          ))
      }
    >
      <Label>{label}</Label>
      <Group className="vps-control vps-combobox__box">
        <Input
          ref={inputRef}
          className="vps-combobox__input"
          placeholder={placeholder}
          onKeyDown={handleKeyDown}
        />
        <span className="vps-combobox__actions">
          {canClear ? (
            <button
              type="button"
              className="vps-combobox__clear"
              aria-label={clearLabel}
              onClick={handleClear}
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
      <ComboboxAnnouncer isPending={isPending} loadingLabel={loadingLabel} />
      <ComboboxPopoverList
        items={items}
        isOpen={hasExplicitOpen ? open : undefined}
        onOpenChange={hasExplicitOpen ? setOpen : undefined}
        isPending={isPending}
        loadingLabel={loadingLabel}
        renderEmptyState={renderEmptyState}
      />
    </AriaComboBox>
  );
}
