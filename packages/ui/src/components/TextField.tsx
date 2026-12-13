// Text field and Text area (Linear ENG-006 §6, §14.1; PLT-60). Built on React Aria
// Components, which supplies the label, hint and error wiring, focus, and validation, and
// the data attributes the stylesheet reads (ADR-013).
import type { RegistryIcon } from "../icons/Icon";
import type { FocusEvent } from "react";
import {
  Input,
  TextArea as AriaTextArea,
  TextField as AriaTextField,
} from "react-aria-components";
import { Icon } from "../icons";
import type { ValidationBehavior, ValidationResult } from "../types";
import { type FieldTextProps } from "./Field";
import { FieldBox } from "./internal/FieldBox";
import { FieldShell } from "./internal/FieldShell";

/** What a text field and a text area both take; appearance has no property but state. */
interface SharedProps extends FieldTextProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onFocus?: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  id?: string;
  autoFocus?: boolean;
  autoComplete?: string;
  maxLength?: number;
  minLength?: number;
  /** Checks the value; return a message, or `true` or nothing when it is valid. */
  validate?: (value: string) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  placeholder?: string;
}

export interface TextFieldProps extends SharedProps {
  type?: "text" | "email" | "url" | "tel" | "password" | "search";
  inputMode?:
    "none" | "text" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";
  /** An icon at the start of the field. A text area has none. */
  icon?: RegistryIcon;
}

/** Single-line text input with label, description, validation, and error message. */
export function TextField({
  label,
  description,
  errorMessage,
  placeholder,
  icon,
  ...behaviour
}: TextFieldProps) {
  return (
    <AriaTextField {...behaviour} className="vps-field" data-kind="text-field">
      <FieldShell label={label} description={description} errorMessage={errorMessage}>
        <FieldBox className="vps-text-input" data-has-icon={icon ? "" : undefined}>
          {icon ? (
            <span
              className="vps-text-input__icon"
              data-disabled={behaviour.isDisabled || undefined}
            >
              <Icon icon={icon} size="md" color="inherit" />
            </span>
          ) : null}
          <Input className="vps-control" placeholder={placeholder} />
        </FieldBox>
      </FieldShell>
    </AriaTextField>
  );
}

export interface TextAreaProps extends SharedProps {
  /** The visible lines before the area scrolls. */
  rows?: number;
}

/** Multi-line text input with label, description, validation, and error message. */
export function TextArea({
  label,
  description,
  errorMessage,
  placeholder,
  rows,
  ...behaviour
}: TextAreaProps) {
  return (
    <AriaTextField {...behaviour} className="vps-field" data-kind="text-area">
      <FieldShell label={label} description={description} errorMessage={errorMessage}>
        <AriaTextArea
          className="vps-control vps-text-area"
          placeholder={placeholder}
          rows={rows}
        />
      </FieldShell>
    </AriaTextField>
  );
}
