// Duration field (Linear ENG-006 §6, §19.4, §19.7, §20.2; DOM-006, DOM-008; ADR-013; PLT-97, PLT-115, PLT-121, PLT-154).
// Text input accepting `1:30`, `1.5` (hours), `90m`, `1h 30m`, `2h`, `0:45`; stores integer
// minutes, formats with `formatDuration` on blur/submit, submits canonical minutes via a hidden
// input (updated synchronously on capture-phase `submit`), and handles owning-form `reset`.
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { Input, TextField as AriaTextField } from "react-aria-components";
import type { ValidationBehavior, ValidationResult } from "../types";
import { formatDuration, MAX_DURATION_MINUTES, parseDuration } from "./duration";
import { type FieldTextProps } from "./Field";
import { FieldBox } from "./internal/FieldBox";
import { FieldShell, normalizeValidationError } from "./internal/FieldShell";

export interface DurationFieldProps extends FieldTextProps {
  /** Controlled duration in integer minutes, or `null` when empty. */
  value?: number | null;
  /** Uncontrolled initial duration in integer minutes, or `null` when empty. */
  defaultValue?: number | null;
  /** Called with integer minutes when committed on blur, Enter or submit, or `null` when cleared. */
  onChange?: (minutes: number | null) => void;
  /** Minimum allowed duration in integer minutes. Defaults to `0`, or to no limit with `allowsNegative`. */
  min?: number;
  /** Maximum allowed duration in integer minutes. */
  max?: number;
  /** Accept a negative duration such as `-2h`, for a change to a budget. Off unless set. */
  allowsNegative?: boolean;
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

type DraftEvaluation =
  | { status: "valid"; minutes: number | null }
  | { status: "invalid"; draft: string; error: string };

/** A form submit put off until the parent has the typed value. */
interface HeldSubmit {
  form: HTMLFormElement;
  submitter: HTMLElement | null;
  minutes: number | null;
}

function formatInitial(minutes: number | null | undefined): string {
  return minutes !== null && minutes !== undefined ? formatDuration(minutes) : "";
}

function formatCanonical(minutes: number | null | undefined): string {
  return minutes !== null && minutes !== undefined ? String(minutes) : "";
}

/** Duration input storing canonical integer minutes and formatting with `formatDuration`. */
export function DurationField({
  label,
  description,
  errorMessage,
  value,
  defaultValue,
  onChange,
  min,
  max,
  allowsNegative = false,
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
  const resetMinutes = defaultValue ?? null;
  const [uncontrolledMinutes, setUncontrolledMinutes] = useState<number | null>(
    resetMinutes,
  );
  const committedMinutes = isControlled ? value : uncontrolledMinutes;
  const setCommittedMinutes = (next: number | null) => {
    if (!isControlled) {
      setUncontrolledMinutes(next);
    }
    onChange?.(next);
  };

  // `null` means the displayed text is derived directly from `committedMinutes`, so a
  // controlled `value` can never drift after a blur/reject/clamp (audit A-23).
  const [draftText, setDraftText] = useState<string | null>(null);
  const [internalError, setInternalError] = useState<string | null>(null);
  const isFocusedRef = useRef(false);
  const prevValueRef = useRef(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const latestCommittedRef = useRef<number | null>(committedMinutes);
  // A submit that waits for a controlled parent to render the value just committed (PLT-154).
  const [heldSubmit, setHeldSubmit] = useState<HeldSubmit | null>(null);
  const resumedSubmitRef = useRef<HeldSubmit | null>(null);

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

  const effectiveMin = allowsNegative
    ? Math.round(min ?? -MAX_DURATION_MINUTES)
    : Math.max(0, Math.round(min ?? 0));
  const effectiveMax = max !== undefined ? Math.round(max) : undefined;
  const displayText = draftText ?? formatInitial(committedMinutes);

  const evaluateDraft = (rawText: string): DraftEvaluation => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      if (isRequired) {
        return { status: "invalid", draft: "", error: "Enter a duration." };
      }
      return { status: "valid", minutes: null };
    }
    const parsed = parseDuration(trimmed, { allowsNegative });
    if (parsed === null) {
      return {
        status: "invalid",
        draft: trimmed,
        error: "Enter a duration like 1:30, 1.5, or 90m.",
      };
    }
    if (parsed < effectiveMin) {
      return {
        status: "invalid",
        draft: trimmed,
        error: `Enter at least ${formatDuration(effectiveMin)}.`,
      };
    }
    if (effectiveMax !== undefined && parsed > effectiveMax) {
      return {
        status: "invalid",
        draft: trimmed,
        error: `Enter at most ${formatDuration(effectiveMax)}.`,
      };
    }
    const customError = validate ? normalizeValidationError(validate(parsed)) : null;
    if (customError) {
      return { status: "invalid", draft: trimmed, error: customError };
    }
    return { status: "valid", minutes: parsed };
  };

  const applyDraftResult = (
    result: DraftEvaluation,
    { notifyIfUnchanged }: { notifyIfUnchanged: boolean },
  ) => {
    if (result.status === "invalid") {
      setDraftText(result.draft);
      setInternalError(result.error);
      return;
    }
    setDraftText(null);
    setInternalError(null);
    if (result.minutes === null) {
      if (committedMinutes !== null && committedMinutes !== undefined) {
        setCommittedMinutes(null);
      }
    } else if (
      notifyIfUnchanged ||
      result.minutes !== committedMinutes ||
      draftText !== null
    ) {
      setCommittedMinutes(result.minutes);
    }
  };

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
      applyDraftResult(evaluateDraft(displayText), { notifyIfUnchanged: true });
    }
    onBlur?.(event);
  };

  // Enter commits. In a form the submit listener does it, for the button and Enter alike.
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (isReadOnly || isDisabled || event.currentTarget.form) return;
    applyDraftResult(evaluateDraft(displayText), { notifyIfUnchanged: false });
  };

  // Latest form handlers kept in a ref so the owning-form listeners stay attached without
  // re-subscribing on every keystroke (audit B-02, PLT-121).
  const formHandlersRef = useRef<{
    onSubmit: (event: SubmitEvent) => void;
    onReset: () => void;
  }>({
    onSubmit: () => {},
    onReset: () => {},
  });

  useEffect(() => {
    latestCommittedRef.current = committedMinutes;
    formHandlersRef.current = {
      onSubmit(event: SubmitEvent) {
        if (isReadOnly || isDisabled) return;
        const resumed = resumedSubmitRef.current;
        resumedSubmitRef.current = null;
        const result: DraftEvaluation = resumed
          ? { status: "valid", minutes: resumed.minutes }
          : evaluateDraft(displayText);
        if (result.status === "invalid") {
          applyDraftResult(result, { notifyIfUnchanged: false });
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        // A controlled form reads its own state in `onSubmit`, and React has not rendered the
        // new value yet. Commit it, and submit again from the effect below once it has.
        if (isControlled && !resumed && result.minutes !== committedMinutes) {
          event.preventDefault();
          event.stopImmediatePropagation();
          setHeldSubmit({
            form: event.currentTarget as HTMLFormElement,
            submitter: event.submitter ?? null,
            minutes: result.minutes,
          });
          applyDraftResult(result, { notifyIfUnchanged: false });
          return;
        }
        if (hiddenInputRef.current) {
          hiddenInputRef.current.value = formatCanonical(result.minutes);
          if (isControlled) {
            queueMicrotask(() => {
              if (hiddenInputRef.current) {
                hiddenInputRef.current.value = formatCanonical(
                  latestCommittedRef.current,
                );
              }
            });
          }
        }
        if (!resumed) applyDraftResult(result, { notifyIfUnchanged: false });
      },
      onReset() {
        setDraftText(null);
        setInternalError(null);
        if (!isControlled) {
          setUncontrolledMinutes(resetMinutes);
        }
        if (hiddenInputRef.current) {
          hiddenInputRef.current.value = formatCanonical(
            isControlled ? value : resetMinutes,
          );
        }
      },
    };
  });

  useEffect(() => {
    const form = inputRef.current?.form ?? hiddenInputRef.current?.form ?? null;
    if (!form) return;

    const handleSubmit = (event: SubmitEvent) => {
      formHandlersRef.current.onSubmit(event);
    };
    const handleReset = () => {
      formHandlersRef.current.onReset();
    };

    // Capture phase ensures invalid drafts cancel submission before React's delegated onSubmit
    // and valid drafts commit synchronously before FormData is read.
    form.addEventListener("submit", handleSubmit, true);
    form.addEventListener("reset", handleReset);
    return () => {
      form.removeEventListener("submit", handleSubmit, true);
      form.removeEventListener("reset", handleReset);
    };
  }, []);

  useEffect(() => {
    if (!heldSubmit) return undefined;
    const { form, submitter } = heldSubmit;
    const resume = () => {
      resumedSubmitRef.current = heldSubmit;
      if (submitter) form.requestSubmit(submitter);
      else form.requestSubmit();
      // The submit listener takes it, so what is left was never dispatched.
      const isIgnored = resumedSubmitRef.current !== null;
      resumedSubmitRef.current = null;
      return !isIgnored;
    };
    if (resume()) return undefined;
    // After a real Enter or click React renders while the held submit event is still being
    // dispatched, and a form ignores `requestSubmit` until that is over.
    const timer = setTimeout(resume);
    return () => clearTimeout(timer);
  }, [heldSubmit]);

  const liveValidateError =
    validate && draftText === null
      ? normalizeValidationError(validate(committedMinutes))
      : null;
  const effectiveInvalid =
    Boolean(isInvalid) || internalError !== null || liveValidateError !== null;
  const effectiveErrorMessage =
    errorMessage ?? internalError ?? liveValidateError ?? undefined;
  const canonicalValue = formatCanonical(committedMinutes);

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
          <Input
            ref={inputRef}
            className="vps-control"
            inputMode="text"
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
          />
        </FieldBox>
      </FieldShell>
      {name ? (
        <input
          ref={hiddenInputRef}
          type="hidden"
          name={name}
          value={canonicalValue}
          disabled={isDisabled}
        />
      ) : null}
    </AriaTextField>
  );
}
