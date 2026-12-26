// Components / Segmented control (PLT-97). Purpose, anatomy, variants, states, keyboard,
// accessibility, do and don't, tokens used (Linear ENG-006 §6, §8, §19.5, §19.7; ADR-013).
import { CalendarRange, FolderKanban, ListTodo, SegmentedControl } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  chipStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

const layoutItems = [
  { id: "list", label: "List", icon: ListTodo },
  { id: "board", label: "Board", icon: FolderKanban },
  { id: "timeline", label: "Timeline", icon: CalendarRange },
] as const;

const twoItems = [
  { id: "hours", label: "Hours" },
  { id: "percent", label: "Percent" },
] as const;

const fiveItems = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "quarter", label: "Quarter" },
  { id: "year", label: "Year" },
] as const;

const rows = ["selected", "unselected"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <SegmentedControl
      aria-label="Layout"
      items={layoutItems}
      defaultSelectedKey={row === "selected" ? "list" : "board"}
      isDisabled={state === "disabled"}
    />
  );
}

export function SegmentedControlStateMatrix() {
  return (
    <StateMatrix
      label="Segmented control states"
      rows={rows}
      rowHeading="First segment"
      states={chipStates}
      target="label"
      render={cell}
    />
  );
}

export function SegmentedControlPage() {
  return (
    <UsagePage
      title="Segmented control"
      summary="A single-select group of 2 to 5 segments. Arrow keys move and select, Home/End jump to the ends, and the selected segment is a neutral fill with primary text."
      links="Linear ENG-006 §6, §8, §19.5, §19.7 · ADR-013 · PLT-97"
      purposeNote="Use Segmented control for switching between 2 to 5 mutually exclusive views or modes (for example List / Board / Timeline in Display options). Use Tabs for page navigation, and Select when there are more than 5 options."
      purpose={
        <SegmentedControl
          aria-label="Layout"
          items={layoutItems}
          defaultSelectedKey="list"
        />
      }
      anatomy={[
        ["Track", "A bg.subtle container with radius.control and no visible border."],
        ["Segment", "Interactive segment at size.control.sm or size.control.md."],
        ["Icon", "Optional leading icon at size.icon.sm."],
        [
          "Selected cue",
          "A bg.pressed fill with primary text, no visible outline and the same weight, so nothing moves (§22.1).",
        ],
      ]}
      variantsNote="Supports 2 to 5 segments, optional leading icons, and sm or md density-token heights."
      variants={
        <>
          <SpecimenRow label="2 segments (text only)">
            <SegmentedControl
              aria-label="Allocation mode"
              items={twoItems}
              defaultSelectedKey="hours"
            />
          </SpecimenRow>
          <SpecimenRow label="3 segments (with icons)">
            <SegmentedControl
              aria-label="Layout"
              items={layoutItems}
              defaultSelectedKey="list"
            />
          </SpecimenRow>
          <SpecimenRow label="5 segments (md)">
            <SegmentedControl
              aria-label="Range"
              items={fiveItems}
              defaultSelectedKey="week"
              size="md"
            />
          </SpecimenRow>
        </>
      }
      statesNote="Selected and unselected segments across default, hover, pressed, focus-visible, and disabled states."
      states={<SegmentedControlStateMatrix />}
      keyboard={[
        ["Tab", "Enters or leaves the control on the currently selected segment."],
        [
          "ArrowRight / ArrowLeft",
          "Moves focus and selects the next or previous segment (mirrored in RTL).",
        ],
        ["Home / End", "Moves focus and selects the first or last enabled segment."],
      ]}
      accessibility={[
        "Requires aria-label on the group.",
        "Built on React Aria RadioGroup + Radio with roving tabindex and automatic RTL mirroring.",
        "The selected segment is a checked radio. It shows a fill and primary text with no visible outline, the accepted exception of §22.1; the outline returns with prefers-contrast: more and in forced colours.",
      ]}
      doItems={[
        "Keep segment labels short (one or two words) and limit groups to 2 to 5 segments.",
        "Always provide a clear aria-label describing what the group switches.",
      ]}
      dontItems={[
        "Do not use Segmented control for more than 5 choices; use Select instead.",
        "Do not use Segmented control for multi-select; use SelectionChipGroup.",
      ]}
      stylesheets={[stylesheetOf("SegmentedControl")]}
    />
  );
}
