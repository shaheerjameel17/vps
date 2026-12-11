// Components / Radio (PLT-60). Radio group and radio.
import { Radio, RadioGroup } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  choiceStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const rows = ["unselected", "selected"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <RadioGroup
      label="Plan"
      selectedKey={row === "selected" ? "team" : null}
      isInvalid={state === "invalid"}
      isDisabled={state === "disabled"}
      errorMessage="Choose a plan."
    >
      <Radio value="team" description="Up to 20 people.">
        Team
      </Radio>
    </RadioGroup>
  );
}

export function RadioStateMatrix() {
  return (
    <StateMatrix
      label="Radio states"
      rows={rows}
      rowHeading="Value"
      states={choiceStates}
      target="label"
      render={cell}
    />
  );
}

export function RadioPage() {
  return (
    <UsagePage
      title="Radio"
      summary="One choice from a short list. All the options are visible, and choosing one clears the others."
      links="Linear ENG-006 §5, §6, §8, §13.3, §14.1 · ADR-013"
      purposeNote="Use radios when there are two to five options and people should compare them. Use a select for longer lists, and checkboxes when more than one answer is allowed."
      purpose={
        <RadioGroup label="View" defaultSelectedKey="list">
          <Radio value="list" description="Rows, grouped by status.">
            List
          </Radio>
          <Radio value="board">Board</Radio>
        </RadioGroup>
      }
      anatomy={[
        [
          "Mark",
          "A circle at size.icon.md. Selected fills with the accent and shows a dot.",
        ],
        ["Label", "To the right of the mark. The mark and the label are one target."],
        ["Description", "Optional, under the label."],
        ["Group", "A label, an optional hint, the radios, and one error."],
      ]}
      variantsNote="Vertical by default, or horizontal for two or three short options."
      variants={
        <>
          <SpecimenRow label="vertical">
            <RadioGroup label="Density" defaultSelectedKey="comfortable">
              <Radio value="comfortable">Comfortable</Radio>
              <Radio value="compact">Compact</Radio>
            </RadioGroup>
          </SpecimenRow>
          <SpecimenRow label="horizontal">
            <RadioGroup label="Theme" orientation="horizontal" defaultSelectedKey="light">
              <Radio value="light">Light</Radio>
              <Radio value="dark">Dark</Radio>
            </RadioGroup>
          </SpecimenRow>
          <SpecimenRow label="required">
            <RadioGroup label="Billing" isRequired description="Choose how to be billed.">
              <Radio value="monthly">Monthly</Radio>
              <Radio value="yearly">Yearly</Radio>
            </RadioGroup>
          </SpecimenRow>
        </>
      }
      statesNote="Unselected and selected in default, hover, pressed, focus-visible, invalid and disabled. Hover, pressed and focus-visible are held here for the picture."
      states={<RadioStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves focus into the group, to the selected radio, or the first if none is. The group is one tab stop.",
        ],
        [
          "Arrow keys",
          "Move to the next or previous radio and select it. Disabled radios are skipped.",
        ],
        ["Space", "Selects the focused radio."],
        ["Shift + Tab", "Moves focus to the previous control."],
      ]}
      accessibility={[
        "A radiogroup named by its label, with real radio inputs sharing one name.",
        "Selected differs from unselected by shape (the dot) as well as colour.",
        "The hint and the error are linked to the group as its description.",
        "An invalid group sets aria-invalid and shows an icon and words.",
        "The mark and the focus ring meet 3:1 and the label 4.5:1, in both themes.",
      ]}
      doItems={[
        "Preselect the safest option when there is a default.",
        "Keep the labels short and parallel.",
        "Describe the difference in the description, not the label.",
      ]}
      dontItems={[
        "Use a single radio; use a checkbox or a switch.",
        "Use more than five radios; use a select.",
        "Use radios for an action that runs on choosing.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("Radio")]}
    />
  );
}
