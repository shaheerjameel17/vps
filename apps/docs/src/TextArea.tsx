// Components / Text area (PLT-60). The same field as the text field, for several lines.
import { TextArea } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  FieldFrame,
  fieldStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const rows = ["empty", "filled"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <TextArea
        label="Description"
        description="Plain text. Up to 500 characters."
        errorMessage="Write a description."
        placeholder="What needs to happen?"
        defaultValue={
          row === "filled" ? "Check the renewal terms against the signed order form." : ""
        }
        isInvalid={state === "invalid"}
        isReadOnly={state === "read-only"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function TextAreaStateMatrix() {
  return (
    <StateMatrix
      label="Text area states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates}
      target="textarea"
      render={cell}
    />
  );
}

export function TextAreaPage() {
  return (
    <UsagePage
      title="Text area"
      summary="Several lines of text. It is a text field that grows, with the same label, hint and error."
      links="Linear ENG-006 §5, §6, §8, §14.1 · ADR-013"
      purposeNote="Use a text area for a description or a note. For reading long text after it is written, use the reading text style, not a field (ENG-006 §15.2)."
      purpose={
        <FieldFrame>
          <TextArea
            label="Description"
            description="Plain text. Up to 500 characters."
            placeholder="What needs to happen?"
          />
        </FieldFrame>
      }
      anatomy={[
        ["Label", "Above the area, label type."],
        [
          "Area",
          "A rounded rectangle, three control heights tall to start, resizable down the page.",
        ],
        ["Hint", "Optional, under the area."],
        ["Error", "Appears while invalid: an icon and the message."],
      ]}
      variantsNote="The visible lines are the rows property. A text area has no icon."
      variants={
        <>
          <SpecimenRow label="default">
            <FieldFrame>
              <TextArea label="Description" placeholder="What needs to happen?" />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="six rows">
            <FieldFrame>
              <TextArea label="Notes" rows={6} placeholder="Add a note" />
            </FieldFrame>
          </SpecimenRow>
        </>
      }
      statesNote="The same six states as the text field, each empty and filled."
      states={<TextAreaStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves focus into the area, and out of it. Tab does not insert a tab character.",
        ],
        ["Enter", "Starts a new line."],
        ["Shift + Tab", "Moves focus to the previous control."],
      ]}
      accessibility={[
        "A real textarea element with its label linked.",
        "The hint and the error are linked as its description; an invalid area sets aria-invalid.",
        "The error has an icon and words, never colour alone.",
        "Text and borders meet the same contrast as the text field in both themes.",
      ]}
      doItems={[
        "Size the area to the expected answer with rows.",
        "Keep the hint short and put limits in it.",
        "Keep the label visible.",
      ]}
      dontItems={[
        "Use it for one line; use a text field.",
        "Hide the resize handle on a field people fill with long text.",
        "Rely on the placeholder to say what the field is.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("TextField")]}
    />
  );
}
