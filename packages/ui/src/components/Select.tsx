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
  type Key,
  type SelectProps as AriaSelectProps,
} from "react-aria-components";
import { Check, ChevronDown, Icon } from "../icons";
import { Description, FieldError, Label } from "./Field";
import { useCoverableOpenState } from "./modalLayer";
import "./Field.css";
import { Popover } from "./Popover";
import "./Select.css";

export interface SelectOption {
  /** What the select reports when this item is chosen. */
  id: string;
  /** The text of the item. It is also what type-ahead matches. */
  label: string;
  /** An optional 16 px icon before the label. */
  icon?: LucideIcon;
  isDisabled?: boolean;
}

export interface SelectProps extends Pick<
  AriaSelectProps<SelectOption>,
  | "isDisabled"
  | "isRequired"
  | "isInvalid"
  | "name"
  | "id"
  | "autoFocus"
  | "isOpen"
  | "defaultOpen"
  | "onOpenChange"
  | "validate"
  | "validationBehavior"
> {
  label: ReactNode;
  description?: ReactNode;
  /** Shown, with an icon, while the select is invalid. */
  errorMessage?: ReactNode;
  /** What the trigger says before a choice. */
  placeholder?: string;
  options: readonly SelectOption[];
  /** The id of the chosen option, for a controlled select. `null` is no choice. */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (id: string | null) => void;
}

const asId = (key: Key | null) => (key === null ? null : String(key));

export function Select({
  label,
  description,
  errorMessage,
  placeholder = "Select an option",
  options,
  value,
  defaultValue,
  onChange,
  isOpen,
  defaultOpen,
  onOpenChange,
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
      value={value}
      defaultValue={defaultValue}
      onChange={(next) => onChange?.(asId(next as Key | null))}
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
