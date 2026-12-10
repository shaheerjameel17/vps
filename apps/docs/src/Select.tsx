// Components / Select (PLT-60). Single selection, with a popover list.
import { CircleCheck, CircleDot, Circle, Select, type SelectOption } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  FieldFrame,
  fieldStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

export const statusOptions: readonly SelectOption[] = [
  { id: "todo", label: "To do", icon: Circle },
  { id: "doing", label: "In progress", icon: CircleDot },
  { id: "done", label: "Done", icon: CircleCheck },
  { id: "archived", label: "Archived", isDisabled: true },
];

const plainOptions: readonly SelectOption[] = [
  { id: "mon", label: "Monday" },
  { id: "tue", label: "Tuesday" },
  { id: "wed", label: "Wednesday" },
];

const rows = ["empty", "chosen"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <Select
        label="Status"
        description="Where the task is now."
        errorMessage="Choose a status."
        placeholder="Select a status"
        options={statusOptions}
        defaultSelectedKey={row === "chosen" ? "doing" : null}
        isInvalid={state === "invalid"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function SelectStateMatrix() {
  return (
    <StateMatrix
      label="Select states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates.filter((state) => state !== "read-only")}
      target="button"
      render={cell}
    />
  );
}

export function SelectPage() {
  return (
    <UsagePage
      title="Select"
      summary="One choice from a list that opens when asked. The trigger looks like a text field; the list is a menu."
      links="Linear ENG-006 §5, §6, §8, §14.1, §14.3 · ADR-013"
      purposeNote="Use a select for one answer from five or more options. Use radios for fewer, and a combobox when people need to search."
      purpose={
        <FieldFrame>
          <Select
            label="Status"
            placeholder="Select a status"
            options={statusOptions}
            defaultSelectedKey="doing"
          />
        </FieldFrame>
      }
      anatomy={[
        ["Label and hint", "As the text field."],
        [
          "Trigger",
          "The field box with the chosen value, or the placeholder, and a chevron.",
        ],
        [
          "Popover",
          "An opaque overlay card: hairline, elevation 2, radius card, 4 px padding, as wide as the trigger.",
        ],
        [
          "Item",
          "A size.control.md row with an inset hover, an optional icon and the label.",
        ],
        ["Check", "A check at the end of the chosen item."],
      ]}
      variantsNote="With and without an icon on each item. The chosen icon repeats in the trigger. Open the Open story to see the list."
      variants={
        <>
          <SpecimenRow label="text only">
            <FieldFrame>
              <Select label="Day" options={plainOptions} placeholder="Select a day" />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="with icons">
            <FieldFrame>
              <Select label="Status" options={statusOptions} defaultSelectedKey="done" />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="required">
            <FieldFrame>
              <Select
                label="Day"
                isRequired
                options={plainOptions}
                placeholder="Select a day"
              />
            </FieldFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Empty and chosen in default, hover, focus-visible, invalid and disabled. The open list, and focus inside it, are in the Open story."
      states={<SelectStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the trigger."],
        [
          "Enter, Space, Arrow Down",
          "Open the list. Arrow Up opens it on the last item.",
        ],
        ["Arrow Up, Arrow Down", "Move through the items. Disabled items are skipped."],
        ["Home, End", "Move to the first and last item."],
        ["Type", "Jumps to the item that starts with the typed text."],
        ["Enter, Space", "Choose the focused item and close the list."],
        ["Escape", "Closes the list without choosing; focus returns to the trigger."],
      ]}
      accessibility={[
        "The trigger is a button with aria-haspopup listbox and aria-expanded; the list is a listbox with option items.",
        "The label names both the trigger and the list; the hint and error are the trigger's description.",
        "The chosen item has a check, so choice is never shown by colour alone.",
        "Focus inside the list is the hover fill plus a ring drawn inside the item, because the card clips outside it.",
        "Text meets 4.5:1 and the field border, chevron, icons and ring 3:1, in both themes.",
        "A hidden native select keeps the value in a form and works with autofill.",
      ]}
      doItems={[
        "Order options the way people think of them, not alphabetically by default.",
        "Use a placeholder that names the choice: Select a status.",
        "Use an icon on every item or on none.",
      ]}
      dontItems={[
        "Use a select for two options; use a switch or radios.",
        "Put actions in the list; use a menu.",
        "Allow several choices; use checkboxes.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("Select")]}
    />
  );
}
