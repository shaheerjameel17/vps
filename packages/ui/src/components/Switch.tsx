// Switch (Linear ENG-006 §6, §8, §14.1; PLT-60). Built on React Aria Components: an input
// with role="switch", so assistive technology says "on" and "off", not "checked"
// (ADR-013). Use it for a setting that takes effect at once; use a checkbox in a form.
import type { ReactNode } from "react";
import { SwitchButton, SwitchField, type SwitchFieldProps } from "react-aria-components";
import { Description, FieldError } from "./Field";
import "./Switch.css";

export interface SwitchProps extends Pick<
  SwitchFieldProps,
  | "isSelected"
  | "defaultSelected"
  | "onChange"
  | "isDisabled"
  | "isReadOnly"
  | "isRequired"
  | "isInvalid"
  | "name"
  | "value"
  | "id"
  | "autoFocus"
  | "validate"
  | "validationBehavior"
> {
  /** The label. It is the accessible name. */
  children: ReactNode;
  description?: ReactNode;
  /** Shown, with an icon, while the switch is invalid. */
  errorMessage?: ReactNode;
}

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
