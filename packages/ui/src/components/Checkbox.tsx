// Checkbox and Checkbox group (Linear ENG-006 §6, §8, §14.1; PLT-60). Built on React Aria
// Components: the field wraps a label that holds the input, so the whole row is the
// target; the description and error are linked to the input by React Aria (ADR-013).
import type { ReactNode } from "react";
import {
  CheckboxButton,
  CheckboxField,
  CheckboxGroup as AriaCheckboxGroup,
} from "react-aria-components";
import type { ValidationBehavior, ValidationResult } from "../types";
import { Description, FieldError, Label } from "./Field";
import "./Checkbox.css";

/** A tick and a dash drawn on the 16 grid; the stroke is the icon stroke token. */
const tick = "M3.5 8.5 6.5 11.5 12.5 4.5";
const dash = "M4 8h8";

export function CheckboxMark({ indeterminate }: { indeterminate: boolean }) {
  return (
    <svg viewBox="0 0 16 16" focusable="false" aria-hidden="true">
      <path d={indeterminate ? dash : tick} />
    </svg>
  );
}

export interface CheckboxProps {
  isSelected?: boolean;
  defaultSelected?: boolean;
  onChange?: (isSelected: boolean) => void;
  /** Neither checked nor unchecked: some of what it stands for is checked. */
  isIndeterminate?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  /** What the checkbox submits with a form, or stands for in a CheckboxGroup. */
  value?: string;
  id?: string;
  autoFocus?: boolean;
  /** Checks whether it is checked; return a message, or `true` or nothing when it is valid. */
  validate?: (isSelected: boolean) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  /** The label. It is the accessible name. */
  children: ReactNode;
  description?: ReactNode;
  /** Shown, with an icon, while the checkbox is invalid. */
  errorMessage?: ReactNode;
}

export function Checkbox({
  children,
  description,
  errorMessage,
  ...behaviour
}: CheckboxProps) {
  return (
    <CheckboxField {...behaviour} className="vps-choice vps-checkbox">
      <CheckboxButton className="vps-choice__button vps-checkbox__button">
        {({ isSelected, isIndeterminate }) => (
          <>
            <span className="vps-checkbox__box">
              {isIndeterminate || isSelected ? (
                <CheckboxMark indeterminate={isIndeterminate} />
              ) : null}
            </span>
            <span className="vps-choice__label">{children}</span>
          </>
        )}
      </CheckboxButton>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </CheckboxField>
  );
}

export interface CheckboxGroupProps {
  /** The values of the checked checkboxes, for a controlled group. */
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  id?: string;
  /** Checks the checked values; return a message, or `true` or nothing when they are valid. */
  validate?: (value: string[]) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  label: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  orientation?: "vertical" | "horizontal";
  /** The checkboxes. */
  children: ReactNode;
}

export function CheckboxGroup({
  label,
  description,
  errorMessage,
  orientation = "vertical",
  children,
  ...behaviour
}: CheckboxGroupProps) {
  return (
    <AriaCheckboxGroup
      {...behaviour}
      className="vps-choice-group"
      data-orientation={orientation}
    >
      <Label>{label}</Label>
      {description ? <Description>{description}</Description> : null}
      <div className="vps-choice-group__items">{children}</div>
      <FieldError>{errorMessage}</FieldError>
    </AriaCheckboxGroup>
  );
}
