// Components / Percent slider (PLT-97). Purpose, anatomy, variants, states, keyboard,
// accessibility, do and don't, tokens used (Linear ENG-006 §6, §8, §19.5, §19.7; ADR-013).
import { PercentSlider } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  FieldFrame,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const sliderStates = ["default", "hover", "focus-visible", "disabled"] as const;
const rows = ["half", "zero"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <PercentSlider
        label="Allocation"
        description="Percentage of daily capacity."
        defaultValue={row === "half" ? 50 : 0}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function PercentSliderStateMatrix() {
  return (
    <StateMatrix
      label="Percent slider states"
      rows={rows}
      rowHeading="Value"
      states={sliderStates}
      target=".vps-percent-slider__thumb"
      render={cell}
    />
  );
}

export function PercentSliderPage() {
  return (
    <UsagePage
      title="Percent slider"
      summary="A 0 to 100 range slider with a filled track, high-contrast thumb, and live-announced numeric readout."
      links="Linear ENG-006 §6, §8, §19.5, §19.7 · ADR-013 · PLT-97"
      purposeNote="Use Percent slider when setting a capacity allocation or completion percentage between 0 and 100."
      purpose={
        <FieldFrame>
          <PercentSlider
            label="Allocation"
            description="Percentage of daily capacity."
            defaultValue={50}
          />
        </FieldFrame>
      }
      anatomy={[
        ["Label", "Above the track at the inline start, label type."],
        [
          "Readout",
          "An output element at the inline end showing the current percentage.",
        ],
        ["Track & fill", "Rounded pill rail with border.field and accent.default fill."],
        ["Thumb", "Surface circle with a focus-width accent border and focus halo."],
        ["Hint", "Optional helper text below the track."],
      ]}
      variantsNote="Supports controlled and uncontrolled values from 0 to 100, optional description, and custom step."
      variants={
        <>
          <SpecimenRow label="default (50%)">
            <FieldFrame>
              <PercentSlider label="Allocation" defaultValue={50} />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="with description">
            <FieldFrame>
              <PercentSlider
                label="Target utilization"
                description="Billable share of working capacity."
                defaultValue={80}
              />
            </FieldFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Zero and half-filled tracks across default, hover, focus-visible, and disabled states."
      states={<PercentSliderStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the slider thumb."],
        ["ArrowRight / ArrowUp", "Increases the value by 1 (mirrored in RTL)."],
        ["ArrowLeft / ArrowDown", "Decreases the value by 1 (mirrored in RTL)."],
        ["PageUp / PageDown", "Increases or decreases the value by 10."],
        ["Home / End", "Jumps to 0 or 100."],
      ]}
      accessibility={[
        "Built on React Aria Slider with a native range input and aria-valuetext.",
        'The percentage readout uses an output element with aria-live="polite" so changes are announced.',
        "Track border, filled bar, and thumb border meet 3:1 contrast in both Light and Dark themes.",
      ]}
      doItems={[
        "Provide a clear visible label and use onChangeEnd when persisting expensive updates.",
      ]}
      dontItems={[
        "Do not use Percent slider for open-ended numbers or durations; use Duration field.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("PercentSlider")]}
    />
  );
}
