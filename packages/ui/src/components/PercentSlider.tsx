// Percent slider (Linear ENG-006 §6, §8, §19.7; ADR-013; PLT-97).
// 0 to 100 slider built on React Aria Slider with a filled track, thumb, and live-announced
// `<output>` readout. Step 1 for arrow keys, 10 for PageUp/PageDown, and Home/End to 0/100.
import type { ReactNode } from "react";
import {
  Slider as AriaSlider,
  SliderOutput as AriaSliderOutput,
  SliderThumb as AriaSliderThumb,
  SliderTrack as AriaSliderTrack,
} from "react-aria-components";
import { Description, Label } from "./Field";

export interface PercentSliderProps {
  /** Visible label and accessible name of the slider. */
  label: ReactNode;
  /** Optional helper text shown below the track. */
  description?: ReactNode;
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
  id?: string;
  name?: string;
}

const MIN_PERCENT = 0;
const MAX_PERCENT = 100;

export function PercentSlider({
  label,
  description,
  value,
  defaultValue,
  onChange,
  onChangeEnd,
  step = 1,
  isDisabled,
  id,
  name,
}: PercentSliderProps) {
  const handleChange = onChange
    ? (next: number | number[]) => {
        onChange(Array.isArray(next) ? (next[0] ?? 0) : next);
      }
    : undefined;

  const handleChangeEnd = onChangeEnd
    ? (next: number | number[]) => {
        onChangeEnd(Array.isArray(next) ? (next[0] ?? 0) : next);
      }
    : undefined;

  return (
    <AriaSlider
      className="vps-percent-slider"
      minValue={MIN_PERCENT}
      maxValue={MAX_PERCENT}
      step={step}
      value={value}
      defaultValue={defaultValue ?? (value === undefined ? 0 : undefined)}
      onChange={handleChange}
      onChangeEnd={handleChangeEnd}
      isDisabled={isDisabled}
      id={id}
    >
      <div className="vps-percent-slider__header">
        <Label>{label}</Label>
        <AriaSliderOutput className="vps-percent-slider__output" aria-live="polite">
          {({ state }) => `${state.getThumbValue(0)}%`}
        </AriaSliderOutput>
      </div>
      <AriaSliderTrack className="vps-percent-slider__track">
        {({ state }) => (
          <>
            <div className="vps-percent-slider__rail" />
            <div
              className="vps-percent-slider__fill"
              style={{ inlineSize: `${state.getThumbPercent(0) * 100}%` }}
            />
            <AriaSliderThumb
              name={name}
              aria-valuetext={`${state.getThumbValue(0)}%`}
              className="vps-percent-slider__thumb"
            />
          </>
        )}
      </AriaSliderTrack>
      {description ? <Description>{description}</Description> : null}
    </AriaSlider>
  );
}
