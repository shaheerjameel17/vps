// Components / Text field (PLT-60). Purpose, anatomy, variants, states, keyboard,
// accessibility, do and don't, tokens used (Linear ENG-006 §6, §8, §14.1).
import { Search, TextField } from "@vps/ui";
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

/** One text field in a row and state of the matrix. */
function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <TextField
        label="Task title"
        description="Shown in lists and in the inbox."
        errorMessage="Enter a title."
        placeholder="Write a title"
        defaultValue={row === "filled" ? "Review the contract" : ""}
        isInvalid={state === "invalid"}
        isReadOnly={state === "read-only"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function TextFieldStateMatrix() {
  return (
    <StateMatrix
      label="Text field states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates}
      target="input"
      render={cell}
    />
  );
}

export function TextFieldPage() {
  return (
    <UsagePage
      title="Text field"
      summary="A single line of text. It always has a visible label, and it can carry a hint, an icon and an error."
      links="Linear ENG-006 §5, §6, §8, §13.1, §14.1 · ADR-013"
      purposeNote="Use a text field for a short answer: a name, a title, an email. Use a text area for several lines, and a select when the answers are a fixed list."
      purpose={
        <FieldFrame>
          <TextField
            label="Task title"
            description="Shown in lists and in the inbox."
            placeholder="Write a title"
          />
        </FieldFrame>
      }
      anatomy={[
        ["Label", "Above the field, label type. A star after it marks a required field."],
        [
          "Field",
          "A rounded rectangle at the size.control.md height with a field border, not a pill.",
        ],
        ["Icon", "Optional, at the start, size.icon.md in the muted icon colour."],
        ["Hint", "Optional, under the field, meta type in the secondary text colour."],
        [
          "Error",
          "Appears while invalid: an icon and the message, in the danger text colour.",
        ],
      ]}
      variantsNote="One field, with or without an icon. The input type decides the keyboard on a touch screen."
      variants={
        <>
          <SpecimenRow label="plain">
            <FieldFrame>
              <TextField label="Task title" placeholder="Write a title" />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="leading icon">
            <FieldFrame>
              <TextField label="Search" placeholder="Search tasks" icon={Search} />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="required">
            <FieldFrame>
              <TextField
                label="Email"
                type="email"
                isRequired
                placeholder="name@example.com"
              />
            </FieldFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Default, hover, focus-visible, invalid, read-only and disabled, each empty and filled. Hover and focus-visible are held here for the picture; React Aria sets the attributes the stylesheet reads."
      states={<TextFieldStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves focus into the field. A disabled field is skipped; a read-only one can be focused.",
        ],
        ["Type", "Edits the value. Escape clears a search field."],
        ["Shift + Tab", "Moves focus to the previous control."],
        ["Enter", "Submits the form the field is in."],
      ]}
      accessibility={[
        "A real input element with its label linked, so the label is its accessible name.",
        "The hint and the error are linked to the input as its description.",
        "An invalid field sets aria-invalid, and the error has an icon and words, so colour is never the only signal.",
        "A required field sets the required attribute; the star is also text, not only colour.",
        "The label, hint, value and error meet 4.5:1 and the field border and focus ring 3:1, in both themes.",
        "Targets meet the desktop minimum at every density, and size.touch on a touch screen.",
      ]}
      doItems={[
        "Always show a label; a placeholder is an example, not a name.",
        "Say what to enter in the hint, and what went wrong in the error.",
        "Use the input type that matches the answer.",
        "Use read-only for a value the person can copy but not change.",
      ]}
      dontItems={[
        "Replace the label with a placeholder.",
        "Show an error by colour alone.",
        "Disable a field without saying why nearby.",
        "Use a text field for a long answer; use a text area.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("TextField")]}
    />
  );
}
