// Percent slider (Linear ENG-006 §6, §8, §19.7; ADR-013; PLT-97, PLT-115).
// 0 to 100 slider built on React Aria Slider with a filled track, thumb, and live-announced
// `<output>` readout. Step 1 for arrow keys, 10 for PageUp/PageDown, and Home/End to 0/100.
import { useEffect, useId, useRef, type ReactNode } from "react";
import {
  Slider as AriaSlider,
  SliderOutput as AriaSliderOutput,
  SliderThumb as AriaSliderThumb,
  SliderTrack as AriaSliderTrack,
} from "react-aria-components";
import type { ValidationBehavior, ValidationResult } from "../types";
import { Label } from "./Field";
import { FieldShell, normalizeValidationError } from "./internal/FieldShell";
import { useControlledState } from "./internal/useControlledState";

export interface PercentSliderProps {
  /** Visible label and accessible name of the slider. */
  label: ReactNode;
  /** Optional helper text shown below the track. */
  description?: ReactNode;
  /** Shown, with an icon, while the slider is invalid. */
  errorMessage?: ReactNode;
  /** Controlled percentage from 0 to 100. */
  value?: number;
  /** Uncontrolled initial percentage from 0 to 100. Defaults to `0`. */
  defaultValue?: number;
  /** Called as the thumb moves. */
  onChange?: (value: number) => void;
  /** Called when dragging or keyboard adjustment finishes. */
  onChangeEnd?: (value: number) => void;
  /** Arrow-key step increment. Defaults to `1` (`PageUp`/`PageDown` step by `10`). */
  step?: number;
  isDisabled?: boolean;
  isInvalid?: boolean;
  /** Checks the percentage; return a message, or `true` or nothing when valid. */
  validate?: (value: number) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  id?: string;
  name?: string;
}

/** The slider says "40%", not "40". */
const percentFormat: Intl.NumberFormatOptions = { style: "unit", unit: "percent" };
const MIN_PERCENT = 0;
const MAX_PERCENT = 100;

/** Percentage range slider with numeric display and validation support. */
export function PercentSlider({
  label,
  description,
  errorMessage,
  value,
  defaultValue,
  onChange,
  onChangeEnd,
  step = 1,
  isDisabled,
  isInvalid,
  validate,
  id,
  name,
}: PercentSliderProps) {
  const errorId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const [currentValue, setCurrentValue] = useControlledState<number>(
    value,
    defaultValue ?? 0,
    onChange,
  );

  const handleChange = (next: number | number[]) => {
    setCurrentValue(Array.isArray(next) ? (next[0] ?? 0) : next);
  };

  const handleChangeEnd = onChangeEnd
    ? (next: number | number[]) => {
        onChangeEnd(Array.isArray(next) ? (next[0] ?? 0) : next);
      }
    : undefined;

  const validationError = validate
    ? normalizeValidationError(validate(currentValue))
    : null;
  const effectiveInvalid = Boolean(isInvalid) || validationError !== null;
  const effectiveErrorMessage = errorMessage ?? validationError ?? undefined;
  const showError = effectiveInvalid && Boolean(effectiveErrorMessage);

  // React Aria's SliderThumb does not forward aria-invalid to the inner <input type="range">.
  useEffect(() => {
    const input =
      trackRef.current?.querySelector<HTMLInputElement>('input[type="range"]');
    if (!input) return;
    if (effectiveInvalid) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
    if (showError) {
      input.setAttribute("aria-describedby", errorId);
    } else {
      input.removeAttribute("aria-describedby");
    }
  }, [effectiveInvalid, showError, errorId]);

  return (
    <AriaSlider
      className="vps-percent-slider"
      minValue={MIN_PERCENT}
      maxValue={MAX_PERCENT}
      step={step}
      formatOptions={percentFormat}
      value={currentValue}
      onChange={handleChange}
      onChangeEnd={handleChangeEnd}
      isDisabled={isDisabled}
      id={id}
      data-invalid={effectiveInvalid || undefined}
    >
      <FieldShell
        description={description}
        errorMessage={effectiveErrorMessage}
        isStandaloneError
        isInvalid={effectiveInvalid}
        errorId={errorId}
      >
        <div className="vps-percent-slider__header">
          <Label>{label}</Label>
          <AriaSliderOutput className="vps-percent-slider__output">
            {({ state }) => `${state.getThumbValue(0)}%`}
          </AriaSliderOutput>
        </div>
        <AriaSliderTrack ref={trackRef} className="vps-percent-slider__track">
          {({ state }) => (
            <>
              <div className="vps-percent-slider__rail" />
              <div
                className="vps-percent-slider__fill"
                style={{ inlineSize: `${state.getThumbPercent(0) * 100}%` }}
              />
              <AriaSliderThumb name={name} className="vps-percent-slider__thumb" />
            </>
          )}
        </AriaSliderTrack>
      </FieldShell>
    </AriaSlider>
  );
}
