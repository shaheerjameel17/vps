// Components / Date range picker (PLT-99). Purpose, anatomy, variants, states, keyboard,
// accessibility, do and don't, tokens used (Linear ENG-006 §6, §8, §19.4, §19.7; DOM-006;
// ADR-013).
import {
  DateRangePicker,
  parseBusinessDate,
  type BusinessDate,
  type DateRange,
  type DateRangePreset,
} from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  FieldFrame,
  fieldStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";
import { isWeekendDay, sampleHolidays, sampleMaxDate, sampleMinDate } from "./DatePicker";

function day(value: string): BusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) throw new Error(`Invalid docs date: ${value}`);
  return parsed;
}

export const sampleRange: DateRange = {
  start: day("2026-12-14"),
  end: day("2026-12-18"),
};

export const samplePresets: readonly DateRangePreset[] = [
  {
    id: "this-week",
    label: "This week",
    range: { start: day("2026-12-14"), end: day("2026-12-20") },
  },
  {
    id: "next-week",
    label: "Next week",
    range: { start: day("2026-12-21"), end: day("2026-12-27") },
  },
  {
    id: "sprint-c04",
    label: "Sprint C04",
    range: { start: day("2026-12-07"), end: day("2026-12-20") },
  },
];

const rows = ["empty", "filled"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <DateRangePicker
        label="Allocation window"
        description="Start through end date."
        errorMessage="Choose a valid date range."
        defaultValue={row === "filled" ? sampleRange : null}
        isInvalid={state === "invalid"}
        isReadOnly={state === "read-only"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function DateRangePickerStateMatrix() {
  return (
    <StateMatrix
      label="Date range picker states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates}
      target="input"
      render={cell}
    />
  );
}

export function DateRangePickerPage() {
  return (
    <UsagePage
      title="Date range picker"
      summary="A start-to-end segmented date input paired with a Monday-first range calendar popover and optional presets. Values are { start, end } BusinessDate pairs."
      links="Linear ENG-006 §6, §8, §19.4, §19.7 · DOM-006 · ADR-013 · PLT-99 · PLT-148"
      purposeNote="Use Date range picker for staffing allocations, time-off requests, and reporting filters (DOM-006). Ranges are inclusive BusinessDate pairs."
      purpose={
        <FieldFrame>
          <DateRangePicker
            label="Allocation window"
            description="Pick a start and end date, or choose a preset."
            defaultValue={sampleRange}
            presets={samplePresets}
            holidays={sampleHolidays}
            isNonWorkingDay={isWeekendDay}
          />
        </FieldFrame>
      }
      anatomy={[
        ["Field label", "Shared Label above the control."],
        [
          "Start & end inputs",
          "Two segmented DateInputs separated by an en-dash inside .vps-control.",
        ],
        [
          "Presets rail",
          "Optional quick-pick range buttons beside the calendar; active presets show a check icon and border.selected outline.",
        ],
        [
          "Range calendar",
          "Monday-first grid highlighting endpoints in accent.default and middle days in bg.selected.",
        ],
      ]}
      variantsNote="Medium and small density sizes, plus presets, min/max bounds, and unavailable dates."
      variants={
        <SpecimenRow label="variants">
          <FieldFrame>
            <DateRangePicker
              label="Medium (default)"
              size="md"
              defaultValue={sampleRange}
            />
          </FieldFrame>
          <FieldFrame>
            <DateRangePicker label="Small density" size="sm" defaultValue={sampleRange} />
          </FieldFrame>
          <FieldFrame>
            <DateRangePicker
              label="With presets & bounds"
              minValue={sampleMinDate}
              maxValue={sampleMaxDate}
              presets={samplePresets}
              isDateUnavailable={isWeekendDay}
            />
          </FieldFrame>
        </SpecimenRow>
      }
      statesNote="Empty and filled across default, hover, focus-visible, invalid, read-only, and disabled."
      states={<DateRangePickerStateMatrix />}
      keyboard={[
        ["Tab", "Moves across start segments, end segments, presets, and calendar."],
        [
          "Digits",
          "Fill the focused segment. The range is reported once both dates are complete and in order.",
        ],
        [
          "ArrowLeft, ArrowRight, ArrowUp, ArrowDown",
          "Adjusts focused segments or moves across days in the range calendar.",
        ],
        [
          "PageUp, PageDown",
          "Moves the calendar by one month (hold Shift for one year).",
        ],
        ["Home, End", "Jumps to the start or end of the current Monday-first week."],
        ["Escape", "Closes the popover and returns focus to the trigger."],
      ]}
      accessibility={[
        "An end before the start, or a year that is not whole, is announced as the field's error in words.",
        "Week starts explicitly on Monday (firstDayOfWeek='mon').",
        "Holidays and non-working days keep non-colour cues across range highlights.",
        "Screen reader: holiday cells append the holiday name and 'holiday' to the computed date label (e.g. 'Friday, 25 December 2026, Christmas Day, holiday', falling back to 'holiday' when unnamed); non-working days append 'non-working day'; range endpoints announce the full selected range; presets outside minValue/maxValue are marked aria-disabled='true'.",
        "Range endpoints use accent.on over accent.default; in-between days use text.primary over bg.selected; today uses a single border.field-hover outline.",
      ]}
      doItems={[
        "Provide concise presets for common planning periods such as This week or Sprint.",
        "Pass BusinessDate values from parseBusinessDate.",
      ]}
      dontItems={[
        "Do not swap the dates yourself. An end before the start is an error the user can read and put right.",
        "Do not omit label.",
      ]}
      stylesheets={[
        stylesheetOf("Field"),
        stylesheetOf("Popover"),
        stylesheetOf("DatePicker"),
        stylesheetOf("DateRangePicker"),
      ]}
    />
  );
}
