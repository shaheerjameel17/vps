// Components / Multi-select (PLT-98). Searchable multi-selection picker with removable chips.
import { MultiSelect } from "@vps/ui";
import { personItems, plainItems, projectItems } from "./Combobox";
import { stylesheetOf } from "./component-data";
import {
  FieldFrame,
  fieldStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const rows = ["empty", "chosen"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <MultiSelect
        label="Assignees"
        description="Pick one or more people."
        errorMessage="Select at least one person."
        placeholder="Add assignees…"
        items={personItems}
        defaultSelectedKeys={row === "chosen" ? new Set(["ananya", "tariq"]) : undefined}
        isInvalid={state === "invalid"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function MultiSelectStateMatrix() {
  return (
    <StateMatrix
      label="Multi-select states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates.filter((state) => state !== "read-only")}
      target="input"
      render={cell}
    />
  );
}

export function MultiSelectPage() {
  return (
    <UsagePage
      title="Multi-select"
      summary="Searchable multi-selection picker with removable selection chips, Backspace-to-remove, and narrow-width overflow."
      links="Linear ENG-006 §6, §8, §14.1, §14.3, §19.2, §19.4, §19.5, §19.7 · ADR-013"
      purposeNote="Use Multi-select when people pick multiple items from a searchable list (such as assignees or projects). For a small fixed set of tags without search, use SelectionChipGroup."
      purpose={
        <FieldFrame>
          <MultiSelect
            label="Assignees"
            placeholder="Add assignees…"
            items={personItems}
            defaultSelectedKeys={new Set(["ananya", "tariq"])}
          />
        </FieldFrame>
      }
      anatomy={[
        ["Label and hint", "Shared field anatomy from Field."],
        [
          "Chip box",
          "Field box holding wrapping SelectionChip pills, the search input, clear-all button, and chevron.",
        ],
        [
          "Overflow chip",
          "On narrow widths (at most size.column.board, 280 px), excess chips collapse into a +N chip that expands on press.",
        ],
        [
          "Popover",
          "Opaque bg.overlay card with 32 px rows and trailing Check marks on chosen items.",
        ],
      ]}
      variantsNote="Plain text, person, and project items, plus narrow-width +N overflow."
      variants={
        <>
          <SpecimenRow label="text">
            <FieldFrame>
              <MultiSelect
                label="Practices"
                placeholder="Add practices…"
                items={plainItems}
                defaultSelectedKeys={new Set(["design", "engineering"])}
              />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="person">
            <FieldFrame>
              <MultiSelect
                label="Assignees"
                placeholder="Add assignees…"
                items={personItems}
                defaultSelectedKeys={new Set(["ananya", "clara"])}
              />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="project">
            <FieldFrame>
              <MultiSelect
                label="Projects"
                placeholder="Add projects…"
                items={projectItems}
                defaultSelectedKeys={new Set(["atlas", "cobalt"])}
              />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="overflow">
            <div
              style={{ maxInlineSize: "var(--size-column-board)", inlineSize: "100%" }}
            >
              <MultiSelect
                label="Projects (narrow)"
                items={projectItems}
                defaultSelectedKeys={new Set(["atlas", "beacon", "cobalt", "delta"])}
                maxVisibleChips={2}
              />
            </div>
          </SpecimenRow>
        </>
      }
      statesNote="Empty and chosen in default, hover, focus-visible, invalid, and disabled. Open, loading, empty, and many-chips states are in dedicated stories."
      states={<MultiSelectStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Enters the chip group once (one Tab stop), then moves to the search input, clear-all, and toggle button.",
        ],
        [
          "Arrow Left, Arrow Right, Home, End",
          "Moves focus between selected chips in the roving chip group.",
        ],
        [
          "Backspace, Delete (on a focused chip)",
          "Removes the focused chip and moves focus to the next chip, previous chip, or input.",
        ],
        [
          "Type",
          "Filters the list (or drives controlled async search), opens the popover, and highlights the first match that can be added.",
        ],
        [
          "Arrow Down, Arrow Up",
          "Opens the list and moves virtual focus while keeping focus in the input.",
        ],
        ["Enter", "Adds the highlighted item, or removes it when it is chosen already."],
        ["Backspace (empty input)", "Removes the last selected chip."],
        [
          "Escape",
          "First Escape closes the popover; second Escape clears the search query.",
        ],
      ]}
      accessibility={[
        "Combobox and listbox roles come from React Aria with multi-selection semantics.",
        "Selected chips form one roving Tab stop with arrow-key navigation and Backspace/Delete removal.",
        "Additions, removals, loading state, and maxSelections limits are announced through the persistent live announcer.",
        "Selected items show a trailing check icon in the list, never colour alone.",
        "Result count is announced politely through the persistent live announcer.",
      ]}
      doItems={[
        "Pass selectedKeys and onSelectionChange (always receives Set<string>).",
        "Control inputValue and onInputChange (and optionally getItem) for server-side async search.",
        "Use maxSelections to cap choices with a popover hint, and maxVisibleChips or narrow widths for +N overflow.",
      ]}
      dontItems={[
        "Put network calls inside the component.",
        "Use Multi-select for single selection; use Combobox or Select.",
      ]}
      stylesheets={[
        stylesheetOf("Field"),
        stylesheetOf("SelectionChip"),
        stylesheetOf("Combobox"),
        stylesheetOf("MultiSelect"),
      ]}
    />
  );
}
