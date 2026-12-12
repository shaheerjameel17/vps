// Duration field (Linear ENG-006 §6, §19.4, §19.7; DOM-006, DOM-008; ADR-013; PLT-97, PLT-115).
// Text input accepting `1:30`, `1.5` (hours), `90m`, `1h 30m`, `2h`, `0:45`; stores integer
// minutes, formats with `formatDuration` on blur, and submits canonical minutes via a hidden input.
import { useEffect, useRef, useState, type FocusEvent } from "react";
import { Input, TextField as AriaTextField } from "react-aria-components";
import type { ValidationBehavior, ValidationResult } from "../types";
import { formatDuration, parseDuration } from "./duration";
import { type FieldTextProps } from "./Field";
import { FieldBox } from "./internal/FieldBox";
import { FieldShell, normalizeValidationError } from "./internal/FieldShell";
import { useControlledState } from "./internal/useControlledState";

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
  /** Checks the canonical duration in minutes (or `null` when empty); return a message, or `true`/nothing when valid. */
  validate?: (value: number | null) => ValidationResult;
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
  validate,
  name,
  id,
  autoFocus,
  validationBehavior,
  onBlur,
  onFocus,
}: DurationFieldProps) {
  const isControlled = value !== undefined;
  const [committedMinutes, setCommittedMinutes] = useControlledState<number | null>(
    value,
    defaultValue ?? null,
    onChange,
  );

  // `null` means the displayed text is derived directly from `committedMinutes`, so a
  // controlled `value` can never drift after a blur/reject/clamp (audit A-23).
  const [draftText, setDraftText] = useState<string | null>(null);
  const [internalError, setInternalError] = useState<string | null>(null);
  const isFocusedRef = useRef(false);
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (!isControlled) return;
    if (prevValueRef.current !== value) {
      prevValueRef.current = value;
      if (!isFocusedRef.current) {
        setDraftText(null);
        setInternalError(null);
      }
    }
  }, [isControlled, value]);

  const effectiveMin = Math.max(0, Math.round(min));
  const effectiveMax = max !== undefined ? Math.round(max) : undefined;
  const displayText = draftText ?? formatInitial(committedMinutes);

  const handleTextChange = (nextText: string) => {
    setDraftText(nextText);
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
      const trimmed = displayText.trim();
      if (!trimmed) {
        if (isRequired) {
          setDraftText("");
          setInternalError("Enter a duration.");
        } else {
          setDraftText(null);
          setInternalError(null);
          if (committedMinutes !== null && committedMinutes !== undefined) {
            setCommittedMinutes(null);
          }
        }
      } else {
        const parsed = parseDuration(trimmed);
        if (parsed === null) {
          setDraftText(trimmed);
          setInternalError("Enter a duration like 1:30, 1.5, or 90m.");
        } else if (parsed < effectiveMin) {
          setDraftText(trimmed);
          setInternalError(`Enter at least ${formatDuration(effectiveMin)}.`);
        } else if (effectiveMax !== undefined && parsed > effectiveMax) {
          setDraftText(trimmed);
          setInternalError(`Enter at most ${formatDuration(effectiveMax)}.`);
        } else {
          const customError = validate
            ? normalizeValidationError(validate(parsed))
            : null;
          if (customError) {
            setDraftText(trimmed);
            setInternalError(customError);
          } else {
            setDraftText(null);
            setInternalError(null);
            setCommittedMinutes(parsed);
          }
        }
      }
    }
    onBlur?.(event);
  };

  const liveValidateError =
    validate && draftText === null
      ? normalizeValidationError(validate(committedMinutes))
      : null;
  const effectiveInvalid =
    Boolean(isInvalid) || internalError !== null || liveValidateError !== null;
  const effectiveErrorMessage =
    errorMessage ?? internalError ?? liveValidateError ?? undefined;
  const canonicalValue =
    committedMinutes !== null && committedMinutes !== undefined
      ? String(committedMinutes)
      : "";

  return (
    <AriaTextField
      className="vps-field vps-duration-field"
      data-kind="duration-field"
      value={displayText}
      onChange={handleTextChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      isRequired={isRequired}
      isInvalid={effectiveInvalid}
      id={id}
      // eslint-disable-next-line jsx-a11y/no-autofocus -- forwards caller-controlled autoFocus to React Aria TextField
      autoFocus={autoFocus}
      validationBehavior={validationBehavior}
    >
      <FieldShell
        label={label}
        description={description}
        errorMessage={effectiveErrorMessage}
      >
        <FieldBox className="vps-text-input">
          <Input className="vps-control" inputMode="text" placeholder={placeholder} />
        </FieldBox>
      </FieldShell>
      {name ? (
        <input type="hidden" name={name} value={canonicalValue} disabled={isDisabled} />
      ) : null}
    </AriaTextField>
  );
}
