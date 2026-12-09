// Components / Switch (PLT-60).
import { Switch } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  choiceStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const rows = ["off", "on"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <Switch
      description="Applies at once."
      errorMessage="This could not be saved."
      isSelected={row === "on"}
      isInvalid={state === "invalid"}
      isDisabled={state === "disabled"}
    >
      Weekly digest
    </Switch>
  );
}

export function SwitchStateMatrix() {
  return (
    <StateMatrix
      label="Switch states"
      rows={rows}
      rowHeading="Value"
      states={choiceStates}
      target="label"
      render={cell}
    />
  );
}

export function SwitchPage() {
  return (
    <UsagePage
      title="Switch"
      summary="A setting that is on or off and takes effect as soon as it is changed."
      links="Linear ENG-006 §5, §6, §8, §13.3, §14.1 · ADR-013"
      purposeNote="Use a switch for a preference or a mode that applies at once, such as a notification. Use a checkbox in a form that has a Save button."
      purpose={
        <Switch defaultSelected description="Applies at once.">
          Weekly digest
        </Switch>
      }
      anatomy={[
        [
          "Track",
          "A pill at size.icon.lg tall and twice as wide. On fills with the accent.",
        ],
        ["Thumb", "A circle that sits at the start when off and the end when on."],
        ["Label", "To the right of the track. The track and the label are one target."],
        ["Description", "Optional, under the label."],
      ]}
      variantsNote="On and off, with or without a description."
      variants={
        <>
          <SpecimenRow label="off">
            <Switch>Weekly digest</Switch>
          </SpecimenRow>
          <SpecimenRow label="on">
            <Switch defaultSelected>Weekly digest</Switch>
          </SpecimenRow>
          <SpecimenRow label="description">
            <Switch description="Sent on Monday morning.">Weekly digest</Switch>
          </SpecimenRow>
        </>
      }
      statesNote="Off and on in default, hover, pressed, focus-visible, invalid and disabled. Hover, pressed and focus-visible are held here for the picture."
      states={<SwitchStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the switch."],
        ["Space", "Turns the switch on or off."],
        ["Shift + Tab", "Moves focus to the previous control."],
      ]}
      accessibility={[
        "A real input with role switch, so assistive technology says on and off.",
        "On and off differ by thumb position as well as colour.",
        "Invalid sets aria-invalid and shows an icon and words.",
        "The track, thumb and focus ring meet 3:1 and the label 4.5:1, in both themes.",
        "The thumb moves in the fast motion token, and jumps under reduced motion.",
      ]}
      doItems={[
        "Label what is on, not the action: Weekly digest.",
        "Apply the change at once, and show if it fails.",
        "Use it for a single setting.",
      ]}
      dontItems={[
        "Use a switch in a form that needs a Save button.",
        "Label it with a verb, such as Enable.",
        "Use two switches to mean one choice; use radios.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("Switch")]}
    />
  );
}
