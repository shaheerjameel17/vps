// Components / Combobox (PLT-98). Searchable single-selection picker with plain-text,
// person, and project item variants.
import { Combobox, type ComboboxItem } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  FieldFrame,
  fieldStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

export const personItems: readonly ComboboxItem[] = [
  { id: "ananya", label: "Ananya Rao", variant: "person", email: "ananya@vulto.co" },
  { id: "tariq", label: "Tariq Mansoor", variant: "person", email: "tariq@vulto.co" },
  { id: "clara", label: "Clara Lindqvist", variant: "person", email: "clara@vulto.co" },
  {
    id: "omar",
    label: "Omar Farooq",
    variant: "person",
    email: "omar@vulto.co",
    isDisabled: true,
  },
];

export const projectItems: readonly ComboboxItem[] = [
  { id: "atlas", label: "Atlas Rebrand", variant: "project", color: "3" },
  { id: "beacon", label: "Beacon Mobile App", variant: "project", color: "6" },
  { id: "cobalt", label: "Cobalt Migration", variant: "project", color: "1" },
  { id: "delta", label: "Delta Portal", variant: "project", color: "9" },
];

export const plainItems: readonly ComboboxItem[] = [
  { id: "design", label: "Design" },
  { id: "engineering", label: "Engineering" },
  { id: "operations", label: "Operations" },
  { id: "strategy", label: "Strategy" },
];

const rows = ["empty", "chosen"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <Combobox
        label="Owner"
        description="Search by name or email."
        errorMessage="Choose an owner."
        placeholder="Search people…"
        items={personItems}
        defaultSelectedKey={row === "chosen" ? "ananya" : null}
        isInvalid={state === "invalid"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function ComboboxStateMatrix() {
  return (
    <StateMatrix
      label="Combobox states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates.filter((state) => state !== "read-only")}
      target="input"
      render={cell}
    />
  );
}

export function ComboboxPage() {
  return (
    <UsagePage
      title="Combobox"
      summary="Searchable single-selection picker. Focus stays in the input while arrowing through the list; typing filters locally or drives async search."
      links="Linear ENG-006 §6, §8, §14.1, §14.3, §19.2, §19.5, §19.7 · ADR-013 · PLT-149"
      purposeNote="Use a combobox when there are too many options to scan in a select, or when results come from a search query. Use a select for five to fifteen static options."
      purpose={
        <FieldFrame>
          <Combobox
            label="Project"
            placeholder="Search projects…"
            items={projectItems}
            defaultSelectedKey="atlas"
          />
        </FieldFrame>
      }
      anatomy={[
        ["Label and hint", "Shared field anatomy from Field."],
        ["Input box", "Field box with text input, inline clear button, and chevron."],
        [
          "Popover",
          "Opaque bg.overlay card with hairline, elevation 2, and 32 px (size.menu-item) rows.",
        ],
        [
          "Item variants",
          "Plain text (optional icon), person (Avatar + name + optional email), or project (colour mark + name).",
        ],
        [
          "States",
          "LoadingState skeletons when fetching; EmptyState inline when no items match.",
        ],
      ]}
      variantsNote="Plain text, person (Avatar + name + optional email), and project (categorical colour mark + name)."
      variants={
        <>
          <SpecimenRow label="text">
            <FieldFrame>
              <Combobox
                label="Practice"
                placeholder="Search practices…"
                items={plainItems}
              />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="person">
            <FieldFrame>
              <Combobox
                label="Owner"
                placeholder="Search people…"
                items={personItems}
                defaultSelectedKey="tariq"
              />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="project">
            <FieldFrame>
              <Combobox
                label="Project"
                placeholder="Search projects…"
                items={projectItems}
                defaultSelectedKey="beacon"
              />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="required">
            <FieldFrame>
              <Combobox
                label="Owner"
                isRequired
                placeholder="Search people…"
                items={personItems}
              />
            </FieldFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Empty and chosen in default, hover, focus-visible, invalid, and disabled. Open, loading, and empty-results states are in dedicated stories."
      states={<ComboboxStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the input."],
        [
          "Type",
          "Filters the list, opens the popover, and highlights the first match that can be chosen.",
        ],
        ["Arrow Down, Arrow Up", "Opens the list if closed, and moves virtual focus."],
        ["Enter", "Picks the highlighted item, writes its label, and closes the list."],
        [
          "Tab or a click elsewhere",
          "Tab picks the highlighted item. A click elsewhere picks nothing: the field shows the chosen label again, or is empty when nothing is chosen.",
        ],
        [
          "Escape",
          "First Escape closes the list and brings the chosen label back; second Escape clears the choice.",
        ],
      ]}
      accessibility={[
        "Combobox and listbox roles come from React Aria; focus stays in the input while arrowing.",
        "Selected item shows a trailing check icon, never colour alone.",
        "Result count is announced politely through the persistent live announcer.",
        "Text meets 4.5:1 and borders, icons, and focus rings meet 3:1 in both themes.",
      ]}
      doItems={[
        "Keep item labels concise so they fit on one 32 px row.",
        "Use person and project variants when picking people or engagements.",
        "Control inputValue and isPending for async search outside the component.",
        "Set selectedKey alone to fill the field: the text is the item's label.",
      ]}
      dontItems={[
        "Put network calls inside the component.",
        "Use a combobox for fewer than five static options; use Select or RadioGroup.",
      ]}
      stylesheets={[stylesheetOf("Field"), stylesheetOf("Combobox")]}
    />
  );
}
