// Components / Filter chip (PLT-61).
import { FilterChip, ListFilter, Users } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  chipStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const rows = ["unpressed", "pressed"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FilterChip
      icon={ListFilter}
      count={3}
      isSelected={row === "pressed"}
      isDisabled={state === "disabled"}
    >
      Assignee
    </FilterChip>
  );
}

export function FilterChipStateMatrix() {
  return (
    <StateMatrix
      label="Filter chip states"
      rows={rows}
      rowHeading="Value"
      states={chipStates}
      render={cell}
    />
  );
}

export function FilterChipPage() {
  return (
    <UsagePage
      title="Filter chip"
      summary="A pill that turns one filter on or off. It sits in a filter bar, next to the other filters, and shows how many values it holds."
      links="Linear ENG-006 §6, §8, §13.3, §14.1 · ADR-013"
      purposeNote="Use a filter chip for a filter a person switches on and off in a view. For choosing among options that are saved or applied together, use a selection chip group."
      purpose={
        <>
          <FilterChip icon={Users} defaultSelected count={2}>
            Assignee
          </FilterChip>
          <FilterChip>Priority</FilterChip>
          <FilterChip>Label</FilterChip>
        </>
      }
      anatomy={[
        [
          "Pill",
          "A button at size.control.sm with the pill radius, bg.subtle and a border.subtle hairline (§22.2).",
        ],
        [
          "Icon",
          "Optional, 14 px, before the label, in the label colour. A check replaces it while the chip is pressed.",
        ],
        ["Label", "The name of the filter in sentence case. It is the accessible name."],
        ["Count", "Optional number after the label, muted, in tabular figures."],
      ]}
      variantsNote="With and without an icon, and with and without a count."
      variants={
        <>
          <SpecimenRow label="label">
            <FilterChip>Status</FilterChip>
          </SpecimenRow>
          <SpecimenRow label="icon">
            <FilterChip icon={Users}>Assignee</FilterChip>
          </SpecimenRow>
          <SpecimenRow label="count">
            <FilterChip count={4}>Label</FilterChip>
          </SpecimenRow>
          <SpecimenRow label="icon and count">
            <FilterChip icon={Users} count={2}>
              Assignee
            </FilterChip>
          </SpecimenRow>
        </>
      }
      statesNote="Unpressed and pressed in default, hover, pressed, focus-visible and disabled. A pressed chip takes the selection fill and border. Hover, pressed and focus-visible are held here for the picture."
      states={<FilterChipStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the chip."],
        ["Space or Enter", "Turns the filter on or off."],
        ["Shift + Tab", "Moves focus to the previous control."],
      ]}
      accessibility={[
        "A real button with aria-pressed, so assistive technology says pressed and not pressed.",
        "Pressed shows a check before the label, and a fill and border that step to the selection colour, so it is never colour alone.",
        "The label and count hold 4.5:1 and the focus ring 3:1, in both themes, on every surface.",
        "The chip is at least 24 px tall, and 44 px on touch screens.",
        "Colour changes use the fast motion token, and stop under reduced motion.",
      ]}
      doItems={[
        "Name the filter, not the action: Assignee.",
        "Leave the check to the chip: it replaces your icon while pressed.",
        "Show the count when the filter holds values.",
        "Keep the chips of one bar in one row, wrapped by the bar.",
      ]}
      dontItems={[
        "Use a filter chip to choose a value that is saved; use a selection chip group.",
        "Put a long sentence in the label.",
        "Show a count of zero.",
      ]}
      stylesheets={[stylesheetOf("internal/chip"), stylesheetOf("FilterChip")]}
    />
  );
}
