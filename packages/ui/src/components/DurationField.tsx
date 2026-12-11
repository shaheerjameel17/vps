// Duration field (Linear ENG-006 §6, §19.4, §19.7; DOM-006, DOM-008; ADR-013; PLT-97).
// Text input accepting `1:30`, `1.5` (hours), `90m`, `1h 30m`, `2h`, `0:45`; stores integer
// minutes and formats with `formatDuration` on blur.
import { useEffect, useRef, useState, type FocusEvent } from "react";
import { Input, TextField as AriaTextField } from "react-aria-components";
import type { ValidationBehavior } from "../types";
import { formatDuration, parseDuration } from "./duration";
import { Description, FieldError, Label, type FieldTextProps } from "./Field";

export interface DurationFieldProps extends FieldTextProps {
  /** Controlled duration in integer minutes, or `null` when empty. */
  value?: number | null;
  /** Uncontrolled initial duration in integer minutes, or `null` when empty. */
  defaultValue?: number | null;
  /** Called with integer minutes when committed on blur, or `null` when cleared. */
  onChange?: (minutes: number | null) => void;
  /** Minimum allowed duration in integer minutes. Defaults to `0`. */
  min?: number;
  /** Maximum allowed duration in integer minutes. */
  max?: number;
  placeholder?: string;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  name?: string;
  id?: string;
  autoFocus?: boolean;
  validationBehavior?: ValidationBehavior;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
}

function formatInitial(minutes: number | null | undefined): string {
  return minutes !== null && minutes !== undefined ? formatDuration(minutes) : "";
}

export function DurationField({
  label,
  description,
  errorMessage,
  value,
  defaultValue,
  onChange,
  min = 0,
  max,
  placeholder = "1:30, 1.5, or 90m",
  isDisabled,
  isReadOnly,
  isRequired,
  isInvalid,
  name,
  id,
  autoFocus,
  validationBehavior,
  onBlur,
  onFocus,
}: DurationFieldProps) {
  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<number | null>(
    defaultValue ?? null,
  );
  const committedMinutes = isControlled ? value : uncontrolledValue;

  const [text, setText] = useState<string>(() => formatInitial(committedMinutes));
  const [internalError, setInternalError] = useState<string | null>(null);
  const isFocusedRef = useRef(false);
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (!isControlled) return;
    if (prevValueRef.current !== value) {
      prevValueRef.current = value;
      if (!isFocusedRef.current) {
        setText(formatInitial(value));
        setInternalError(null);
      }
    }
  }, [isControlled, value]);

  const effectiveMin = Math.max(0, Math.round(min));
  const effectiveMax = max !== undefined ? Math.round(max) : undefined;

  const handleTextChange = (nextText: string) => {
    setText(nextText);
    if (internalError !== null) {
      setInternalError(null);
    }
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;
    if (!isReadOnly && !isDisabled) {
      const trimmed = text.trim();
      if (!trimmed) {
        setText("");
        if (isRequired) {
          setInternalError("Enter a duration.");
        } else {
          setInternalError(null);
          if (!isControlled) setUncontrolledValue(null);
          if (committedMinutes !== null && committedMinutes !== undefined) {
            onChange?.(null);
          }
        }
      } else {
        const parsed = parseDuration(trimmed);
        if (parsed === null) {
          setInternalError("Enter a duration like 1:30, 1.5, or 90m.");
        } else if (parsed < effectiveMin) {
          setInternalError(`Enter at least ${formatDuration(effectiveMin)}.`);
        } else if (effectiveMax !== undefined && parsed > effectiveMax) {
          setInternalError(`Enter at most ${formatDuration(effectiveMax)}.`);
        } else {
          setInternalError(null);
          setText(formatDuration(parsed));
          if (!isControlled) setUncontrolledValue(parsed);
          onChange?.(parsed);
        }
      }
    }
    onBlur?.(event);
  };

  const effectiveInvalid = Boolean(isInvalid) || internalError !== null;
  const effectiveErrorMessage = errorMessage ?? internalError ?? undefined;

  return (
    <AriaTextField
      className="vps-field vps-duration-field"
      data-kind="duration-field"
      value={text}
      onChange={handleTextChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      isRequired={isRequired}
      isInvalid={effectiveInvalid}
      name={name}
      id={id}
      autoFocus={autoFocus}
      validationBehavior={validationBehavior}
    >
      <Label>{label}</Label>
      <div className="vps-text-input">
        <Input className="vps-control" inputMode="text" placeholder={placeholder} />
      </div>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{effectiveErrorMessage}</FieldError>
    </AriaTextField>
  );
}
