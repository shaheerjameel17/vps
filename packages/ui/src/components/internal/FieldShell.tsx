// Internal field anatomy shell (Linear PLT-115, audit A-25 & A-23).
// Renders the exact Label / control / Description / FieldError sequence shared by inputs.
import type { ReactNode } from "react";
import { CircleAlert, Icon } from "../../icons";
import type { ValidationResult } from "../../types";
import { Description, FieldError, Label } from "../Field";

/** Converts a Vulto `ValidationResult` into a single error message string, or `null`. */
export function normalizeValidationError(result: ValidationResult): string | null {
  if (typeof result === "string") {
    return result.length > 0 ? result : null;
  }
  if (Array.isArray(result)) {
    const joined = result.filter(Boolean).join(" ");
    return joined.length > 0 ? joined : null;
  }
  return null;
}

/** Static error message for controls (such as Slider) whose RAC root has no FieldErrorContext. */
export function StaticFieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span id={id} className="vps-field-error" role="alert">
      <Icon icon={CircleAlert} size="sm" color="inherit" />
      <span>{children}</span>
    </span>
  );
}

export interface FieldShellProps {
  /** Visible label; omit when the RAC root provides `aria-label` or renders a custom header. */
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  /** When true, uses `StaticFieldError` instead of React Aria's `FieldError`. */
  isStandaloneError?: boolean;
  /** Rendered only when `isStandaloneError` is true. */
  isInvalid?: boolean;
  /** Optional `id` for `StaticFieldError` to wire `aria-describedby`. */
  errorId?: string;
  children: ReactNode;
}

/** Shared Label -> control -> Description -> FieldError wrapper with zero extra DOM nodes. */
export function FieldShell({
  label,
  description,
  errorMessage,
  isStandaloneError = false,
  isInvalid = false,
  errorId,
  children,
}: FieldShellProps) {
  return (
    <>
      {label !== undefined ? <Label>{label}</Label> : null}
      {children}
      {description ? <Description>{description}</Description> : null}
      {isStandaloneError ? (
        isInvalid && errorMessage ? (
          <StaticFieldError id={errorId}>{errorMessage}</StaticFieldError>
        ) : null
      ) : (
        <FieldError>{errorMessage}</FieldError>
      )}
    </>
  );
}
