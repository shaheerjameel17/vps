// The pieces every field shares (ENG-006 §6, §8; PLT-60): the Label, the Description and
// the FieldError. They are React Aria's Label, Text (slot "description") and FieldError,
// so each one wires itself to the input (htmlFor, aria-describedby, aria-errormessage)
// inside any field of this package, and the PLT-61 components reuse them.
import type { ReactNode } from "react";
import {
  FieldError as AriaFieldError,
  Label as AriaLabel,
  Text,
} from "react-aria-components";
import { CircleAlert, Icon } from "../icons";
import "./Field.css";

/** The name of a field. It is the accessible name, so a field always has one. */
export function Label({ children }: { children: ReactNode }) {
  return <AriaLabel className="vps-label">{children}</AriaLabel>;
}

/** The hint under a field. React Aria links it to the input as its description. */
export function Description({ children }: { children: ReactNode }) {
  return (
    <Text slot="description" className="vps-description">
      {children}
    </Text>
  );
}

/**
 * The error message. It appears only while the field is invalid, and it is an icon and
 * words, so an error is never shown by colour alone (ENG-006 §8). Give it the message,
 * or leave it empty to show the browser's or the `validate` function's own messages.
 */
export function FieldError({ children }: { children?: ReactNode }) {
  return (
    <AriaFieldError className="vps-field-error">
      {({ validationErrors }) => (
        <>
          <Icon icon={CircleAlert} size="sm" color="inherit" />
          <span>{children ?? validationErrors.join(" ")}</span>
        </>
      )}
    </AriaFieldError>
  );
}

/** The parts of a field that every component below takes as properties. */
export interface FieldTextProps {
  /** The visible name. Required: it is the accessible name. */
  label: ReactNode;
  /** A hint under the field. */
  description?: ReactNode;
  /** Shown, with an icon, while the field is invalid. */
  errorMessage?: ReactNode;
}
