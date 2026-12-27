// Components / Selection chip (PLT-61).
import { Check, Circle, SelectionChipGroup, type SelectionChipItem } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  chipStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

export const teams: SelectionChipItem[] = [
  { id: "design", label: "Design" },
  { id: "delivery", label: "Delivery" },
  { id: "finance", label: "Finance" },
  { id: "legal", label: "Legal", isDisabled: true },
];

const rows = ["unselected", "selected"] as const;
const noop = () => undefined;

function cell(row: string, state: MatrixState) {
  return (
    <SelectionChipGroup
      label="Team"
      items={[{ id: "design", label: "Design" }]}
      selectedKey={row === "selected" ? "design" : null}
      onRemove={noop}
      isDisabled={state === "disabled"}
    />
  );
}

export function SelectionChipStateMatrix() {
  return (
    <StateMatrix
      label="Selection chip states"
      rows={rows}
      rowHeading="Value"
      states={chipStates}
      target=".vps-selection-chip"
      render={cell}
    />
  );
}

export function SelectionChipPage() {
  return (
    <UsagePage
      title="Selection chip"
      summary="Pills in a group that choose one value or several. A chip can offer a remove button, for values a person has added."
      links="Linear ENG-006 §6, §8, §13.3, §14.1 · ADR-013"
      purposeNote="Use a selection chip group to choose among a few visible options, or to show the values a person has picked and let them remove one. For one filter that switches on and off, use a filter chip."
      purpose={
        <SelectionChipGroup
          label="Teams"
          selectionMode="multiple"
          defaultSelectedKeys={new Set(["design"])}
          items={teams}
        />
      }
      anatomy={[
        ["Group", "A grid of chips that wraps. It is one tab stop, named by its label."],
        [
          "Chip",
          "A pill at size.control.sm with the pill radius, bg.subtle and a border.subtle hairline (§22.2).",
        ],
        [
          "Icon",
          "Optional, 14 px, before the label. A check replaces it while the chip is selected.",
        ],
        [
          "Remove button",
          "Optional circle at the end, the full height of the chip. Its name is Remove and the chip's label.",
        ],
      ]}
      variantsNote="Single and multiple selection, with icons, and removable."
      variants={
        <>
          <SpecimenRow label="single">
            <SelectionChipGroup
              label="One team"
              defaultSelectedKey="design"
              items={teams}
            />
          </SpecimenRow>
          <SpecimenRow label="multiple">
            <SelectionChipGroup
              label="Some teams"
              selectionMode="multiple"
              defaultSelectedKeys={new Set(["design", "finance"])}
              items={teams}
            />
          </SpecimenRow>
          <SpecimenRow label="icons">
            <SelectionChipGroup
              label="Progress"
              selectionMode="multiple"
              items={[
                { id: "a", label: "Done", icon: Check },
                { id: "b", label: "Open", icon: Circle },
              ]}
            />
          </SpecimenRow>
          <SpecimenRow label="removable">
            <SelectionChipGroup
              label="Added teams"
              items={teams.slice(0, 3)}
              onRemove={noop}
            />
          </SpecimenRow>
        </>
      }
      statesNote="Unselected and selected in default, hover, pressed, focus-visible and disabled, with a remove button. A selected chip takes the selection fill and border. Hover, pressed and focus-visible are held here for the picture."
      states={<SelectionChipStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves focus into the group, to one chip, and out of it on the next press.",
        ],
        ["Arrow keys", "Move between chips."],
        [
          "Space or Enter",
          "Chooses the focused chip. In a single group it replaces the choice.",
        ],
        ["Backspace or Delete", "Removes the focused chip, when the group can remove."],
        ["Shift + Tab", "Moves focus to the previous control."],
      ]}
      accessibility={[
        "A grid of rows, so assistive technology says selected and not selected for each chip.",
        "Selected shows a check before the label, and a fill and border that step to the selection colour, so it is never colour alone.",
        "The remove button is named Remove plus the chip's label, such as Remove Design, and also answers to Backspace and Delete.",
        "The label holds 4.5:1, the remove icon and focus ring 3:1, in both themes, on every surface.",
        "A chip and its remove button are at least 24 px tall, and 44 px on touch screens.",
      ]}
      doItems={[
        "Give the group a name: Teams.",
        "Remove the chip from your list when the group reports it.",
        "Keep labels short, one word or two.",
      ]}
      dontItems={[
        "Offer remove on values a person cannot add back.",
        "Use chips for more than about a dozen options; use a select.",
        "Rely on the fill alone to show which chip is chosen; the check does that.",
      ]}
      stylesheets={[stylesheetOf("internal/chip"), stylesheetOf("SelectionChip")]}
    />
  );
}
