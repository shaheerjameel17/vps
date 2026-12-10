// Select, single selection (Linear ENG-006 §6, §14.3; PLT-60). Built on React Aria
// Components: the trigger is a button with aria-haspopup="listbox", the list is a
// listbox in a popover, and type-ahead, arrow keys, Home, End, Enter, Space and Escape
// are React Aria's (ADR-013).
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  ListBox,
  ListBoxItem,
  Select as AriaSelect,
  SelectValue,
} from "react-aria-components";
import { Check, ChevronDown, Icon } from "../icons";
import type { Key, ValidationBehavior, ValidationResult } from "../types";
import { Description, FieldError, Label } from "./Field";
import { useCoverableOpenState } from "./modalLayer";
import "./Field.css";
import { Popover } from "./Popover";
import "./Select.css";
import { keyOrNull } from "./selection";

export interface SelectOption {
  /** What the select reports when this item is chosen. */
  id: Key;
  /** The text of the item. It is also what type-ahead matches. */
  label: string;
  /** An optional 16 px icon before the label. */
  icon?: LucideIcon;
  isDisabled?: boolean;
}

export interface SelectProps {
  isDisabled?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  id?: string;
  autoFocus?: boolean;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** Checks the chosen key; return a message, or `true` or nothing when it is valid. */
  validate?: (key: Key | null) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  label: ReactNode;
  description?: ReactNode;
  /** Shown, with an icon, while the select is invalid. */
  errorMessage?: ReactNode;
  /** What the trigger says before a choice. */
  placeholder?: string;
  options: readonly SelectOption[];
  /** The key of the chosen option, for a controlled select. `null` is no choice. */
  selectedKey?: Key | null;
  defaultSelectedKey?: Key | null;
  /** Hears the key of the chosen option. */
  onSelectionChange?: (key: Key | null) => void;
}

export function Select({
  label,
  description,
  errorMessage,
  placeholder = "Select an option",
  options,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  isOpen,
  defaultOpen,
  onOpenChange,
  validate,
  ...behaviour
}: SelectProps) {
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  return (
    <AriaSelect<SelectOption>
      {...behaviour}
      isOpen={open}
      onOpenChange={setOpen}
      className="vps-field"
      data-kind="select"
      placeholder={placeholder}
      value={selectedKey}
      defaultValue={defaultSelectedKey}
      onChange={(next) => onSelectionChange?.(keyOrNull(next as string | number | null))}
      validate={
        validate && ((next) => validate(keyOrNull(next as string | number | null)))
      }
    >
      <Label>{label}</Label>
      <AriaButton className="vps-control vps-select__trigger">
        <SelectValue<SelectOption> className="vps-select__value">
          {({ selectedItems, isPlaceholder, defaultChildren }) => {
            const chosen = options.find((option) => option.id === selectedItems[0]?.id);
            if (isPlaceholder || !chosen) return defaultChildren;
            return (
              <>
                {chosen.icon ? (
                  <span className="vps-select__icon">
                    <Icon icon={chosen.icon} size="md" color="inherit" />
                  </span>
                ) : null}
                {chosen.label}
              </>
            );
          }}
        </SelectValue>
        <span className="vps-select__chevron" aria-hidden="true">
          <Icon icon={ChevronDown} size="md" color="inherit" />
        </span>
      </AriaButton>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
      <Popover className="vps-select__popover" placement="bottom start">
        <ListBox className="vps-select__list" items={options}>
          {(option) => (
            <ListBoxItem
              id={option.id}
              textValue={option.label}
              isDisabled={option.isDisabled}
              className="vps-select__item"
            >
              {({ isSelected }) => (
                <>
                  {option.icon ? (
                    <span className="vps-select__icon">
                      <Icon icon={option.icon} size="md" color="inherit" />
                    </span>
                  ) : null}
                  <span className="vps-select__item-label">{option.label}</span>
                  {isSelected ? (
                    <span className="vps-select__item-check">
                      <Icon icon={Check} size="md" color="inherit" />
                    </span>
                  ) : null}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
