// Switch (Linear ENG-006 §6, §8, §14.1; PLT-60). Built on React Aria Components: an input
// with role="switch", so assistive technology says "on" and "off", not "checked"
// (ADR-013). Use it for a setting that takes effect at once; use a checkbox in a form.
import type { ReactNode } from "react";
import { SwitchButton, SwitchField } from "react-aria-components";
import type { ValidationBehavior, ValidationResult } from "../types";
import { Description, FieldError } from "./Field";

export interface SwitchProps {
  isSelected?: boolean;
  defaultSelected?: boolean;
  onChange?: (isSelected: boolean) => void;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  /** What the switch submits with a form while it is on. */
  value?: string;
  id?: string;
  autoFocus?: boolean;
  /** Checks whether it is on; return a message, or `true` or nothing when it is valid. */
  validate?: (isSelected: boolean) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  /** The label. It is the accessible name. */
  children: ReactNode;
  description?: ReactNode;
  /** Shown, with an icon, while the switch is invalid. */
  errorMessage?: ReactNode;
}

/** Binary toggle switch for immediate-effect settings. */
export function Switch({
  children,
  description,
  errorMessage,
  ...behaviour
}: SwitchProps) {
  return (
    <SwitchField {...behaviour} className="vps-choice vps-switch">
      <SwitchButton className="vps-choice__button vps-switch__button">
        <span className="vps-switch__track">
          <span className="vps-switch__thumb" />
        </span>
        <span className="vps-choice__label">{children}</span>
      </SwitchButton>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </SwitchField>
  );
}
