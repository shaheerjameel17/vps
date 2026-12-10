// Radio group and Radio (Linear ENG-006 §6, §8, §14.1; PLT-60). Built on React Aria
// Components: the group is a radiogroup with one tab stop and arrow-key selection, and each
// radio's description is linked to its input (ADR-013).
import type { ReactNode } from "react";
import {
  RadioButton,
  RadioField,
  RadioGroup as AriaRadioGroup,
} from "react-aria-components";
import type { ValidationBehavior, ValidationResult } from "../types";
import { Description, FieldError, Label } from "./Field";
import "./Radio.css";

export interface RadioGroupProps {
  /** The value of the chosen radio, for a controlled group. `null` is no choice. */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string) => void;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  id?: string;
  /** Checks the chosen value; return a message, or `true` or nothing when it is valid. */
  validate?: (value: string | null) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  label: ReactNode;
  description?: ReactNode;
  /** Shown, with an icon, while the group is invalid. */
  errorMessage?: ReactNode;
  orientation?: "vertical" | "horizontal";
  /** The radios. */
  children: ReactNode;
}

export function RadioGroup({
  label,
  description,
  errorMessage,
  orientation = "vertical",
  children,
  ...behaviour
}: RadioGroupProps) {
  return (
    <AriaRadioGroup
      {...behaviour}
      orientation={orientation}
      className="vps-choice-group"
      data-orientation={orientation}
    >
      <Label>{label}</Label>
      {description ? <Description>{description}</Description> : null}
      <div className="vps-choice-group__items">{children}</div>
      <FieldError>{errorMessage}</FieldError>
    </AriaRadioGroup>
  );
}

export interface RadioProps {
  /** What the group reports when this radio is chosen. */
  value: string;
  isDisabled?: boolean;
  id?: string;
  /** The label. It is the accessible name. */
  children: ReactNode;
  description?: ReactNode;
}

export function Radio({ children, description, ...behaviour }: RadioProps) {
  return (
    <RadioField {...behaviour} className="vps-choice vps-radio">
      <RadioButton className="vps-choice__button vps-radio__button">
        <span className="vps-radio__mark" />
        <span className="vps-choice__label">{children}</span>
      </RadioButton>
      {description ? <Description>{description}</Description> : null}
    </RadioField>
  );
}
