// Components / Checkbox (PLT-60). Checkbox and checkbox group.
import { Checkbox, CheckboxGroup } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  choiceStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const rows = ["unchecked", "checked", "indeterminate"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <Checkbox
      description="Sent once a day."
      errorMessage="Choose at least one."
      isSelected={row === "checked"}
      isIndeterminate={row === "indeterminate"}
      isInvalid={state === "invalid"}
      isDisabled={state === "disabled"}
    >
      Email me
    </Checkbox>
  );
}

export function CheckboxStateMatrix() {
  return (
    <StateMatrix
      label="Checkbox states"
      rows={rows}
      rowHeading="Value"
      states={choiceStates}
      target="label"
      render={cell}
    />
  );
}

export function CheckboxPage() {
  return (
    <UsagePage
      title="Checkbox"
      summary="A yes or no that is saved with the form. A group of checkboxes is a list of independent choices, and a parent checkbox can sit between checked and unchecked."
      links="Linear ENG-006 §5, §6, §8, §13.3, §14.1 · ADR-013"
      purposeNote="Use a checkbox when a person may pick any number of options, or one option that is saved with a form. For a setting that applies at once, use a switch. For exactly one of several, use radios."
      purpose={
        <CheckboxGroup
          label="Notify me about"
          defaultSelectedKeys={new Set(["mentions"])}
        >
          <Checkbox value="mentions" description="When someone writes @you.">
            Mentions
          </Checkbox>
          <Checkbox value="assigned">Assigned to me</Checkbox>
        </CheckboxGroup>
      }
      anatomy={[
        [
          "Box",
          "A square at size.icon.md with the mark radius. Checked fills with the accent.",
        ],
        [
          "Mark",
          "A tick when checked, a dash when indeterminate, nothing when unchecked.",
        ],
        ["Label", "To the right of the box. The box and the label are one target."],
        ["Description", "Optional, under the label, aligned with it."],
        ["Group", "A label, an optional hint, the rows, and one error for all of them."],
      ]}
      variantsNote="Single and in a group, vertical or horizontal."
      variants={
        <>
          <SpecimenRow label="single">
            <Checkbox>Remember me</Checkbox>
          </SpecimenRow>
          <SpecimenRow label="with description">
            <Checkbox description="You can change this later.">Email me</Checkbox>
          </SpecimenRow>
          <SpecimenRow label="group">
            <CheckboxGroup
              label="Days"
              orientation="horizontal"
              defaultSelectedKeys={new Set(["mon"])}
            >
              <Checkbox value="mon">Mon</Checkbox>
              <Checkbox value="tue">Tue</Checkbox>
              <Checkbox value="wed">Wed</Checkbox>
            </CheckboxGroup>
          </SpecimenRow>
          <SpecimenRow label="required group">
            <CheckboxGroup label="Regions" isRequired description="Pick one or more.">
              <Checkbox value="emea">EMEA</Checkbox>
              <Checkbox value="apac">APAC</Checkbox>
            </CheckboxGroup>
          </SpecimenRow>
        </>
      }
      statesNote="Unchecked, checked and indeterminate in default, hover, pressed, focus-visible, invalid and disabled. Hover, pressed and focus-visible are held here for the picture."
      states={<CheckboxStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the checkbox. Each checkbox in a group is a tab stop."],
        ["Space", "Toggles the checkbox. An indeterminate one becomes checked."],
        ["Shift + Tab", "Moves focus to the previous control."],
      ]}
      accessibility={[
        "A real checkbox input; indeterminate is set on the input, so assistive technology reads it as mixed.",
        "A group is role group, named by its label, with the hint and error as its description.",
        "The three states differ by shape (empty, tick, dash) as well as colour.",
        "Invalid sets aria-invalid, moves the border, and shows an icon and words.",
        "The box and the focus ring meet 3:1 and the label 4.5:1, in both themes.",
        "The whole row is the target, at least size.control.sm tall.",
      ]}
      doItems={[
        "Write labels that read as true or false: Email me.",
        "Use indeterminate only for a parent of a partly chosen list.",
        "Group related checkboxes under one label.",
      ]}
      dontItems={[
        "Use a checkbox for a choice that applies at once; use a switch.",
        "Use a checkbox to pick exactly one of several; use radios.",
        "Put an action in the label, such as Click to send.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("Checkbox")]}
    />
  );
}
