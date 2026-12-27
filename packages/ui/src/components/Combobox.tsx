// Combobox, single selection with search (Linear ENG-006 §6, §14.1, §14.3, §19.2, §19.5,
// §19.7; ADR-013; PLT-98). Built on React Aria Components' ComboBox: focus stays in the
// input while arrowing through the listbox, ArrowDown opens, the first match is highlighted while
// typing so Enter picks it (PLT-149), first Escape closes, second Escape clears, and the clear
// button resets both query and selection. Text that is not a choice does not outlive the edit:
// leaving the field shows the chosen label again, or nothing.
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  Button as AriaButton,
  ComboBox as AriaComboBox,
  Input,
} from "react-aria-components";
import { ChevronDown, Icon, X } from "../icons";
import type { Key, ValidationBehavior, ValidationResult } from "../types";
import {
  ComboboxAnnouncer,
  ComboboxFirstMatch,
  ComboboxPopoverList,
  useChosenLabel,
  type ComboboxItem,
} from "./comboboxShared";
import { FieldBox } from "./internal/FieldBox";
import { FieldShell } from "./internal/FieldShell";
import { useControlledState } from "./internal/useControlledState";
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
  /** The text, for an app that controls it (async search). Without it the field shows the chosen item's label. */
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

/** Searchable single-selection picker supporting plain, person, and project items and async loading. */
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
  const [currentKey, setCurrentKey] = useControlledState<Key | null>(
    selectedKey,
    defaultSelectedKey ?? null,
    onSelectionChange,
  );
  const chosenLabel = useChosenLabel(items, currentKey);
  // What is being typed. `null` shows the chosen label, so the two cannot drift (PLT-149).
  const [draft, setDraft] = useState<string | null>(defaultInputValue ?? null);
  const [draftKey, setDraftKey] = useState(currentKey);
  if (draftKey !== currentKey) {
    setDraftKey(currentKey);
    setDraft(null);
  }
  const isControlledInput = inputValue !== undefined;
  const currentInput = inputValue ?? draft ?? chosenLabel;
  const inputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (next: string) => {
    setDraft(next);
    onInputChange?.(next);
  };

  // React Aria reports the picked key here, and the unchanged key when the field is left or the
  // list closed with other text in it. Either way the text becomes the label of that key.
  const handleSelectionChange = (next: string | number | null) => {
    const key = keyOrNull(next);
    if (key !== currentKey) setCurrentKey(key);
    setDraft(null);
    if (isControlledInput) {
      const label =
        key === currentKey
          ? chosenLabel
          : (items.find((item) => item.id === key)?.label ?? "");
      if (label !== inputValue) onInputChange?.(label);
    }
  };

  const handleClear = () => {
    if (currentKey !== null) setCurrentKey(null);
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
      // Typing opens the list. Text that we put back ourselves must not open it again.
      menuTrigger={draft === null ? "manual" : "input"}
      validate={
        validate &&
        ((next) =>
          validate(
            keyOrNull((next as { selectedKey: string | number | null }).selectedKey),
          ))
      }
    >
      <FieldShell label={label} description={description} errorMessage={errorMessage}>
        <FieldBox as="group" className="vps-control vps-combobox__box">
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
        </FieldBox>
      </FieldShell>
      <ComboboxAnnouncer isPending={isPending} loadingLabel={loadingLabel} />
      <ComboboxPopoverList
        items={items}
        isOpen={hasExplicitOpen ? open : undefined}
        onOpenChange={hasExplicitOpen ? setOpen : undefined}
        isPending={isPending}
        loadingLabel={loadingLabel}
        renderEmptyState={renderEmptyState}
      />
      {/* After the list, whose own focus effect runs when it opens. */}
      {isPending ? null : <ComboboxFirstMatch chosenLabel={chosenLabel} />}
    </AriaComboBox>
  );
}
