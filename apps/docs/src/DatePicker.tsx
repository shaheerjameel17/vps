// Components / Date picker (PLT-99). Purpose, anatomy, variants, states, keyboard,
// accessibility, do and don't, tokens used (Linear ENG-006 §6, §8, §19.4, §19.7; DOM-006;
// ADR-013).
import {
  DatePicker,
  parseBusinessDate,
  type BusinessDate,
  type DateHoliday,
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

function day(value: string): BusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) throw new Error(`Invalid docs date: ${value}`);
  return parsed;
}

export const sampleDate: BusinessDate = day("2026-12-14");
export const sampleMinDate: BusinessDate = day("2026-12-07");
export const sampleMaxDate: BusinessDate = day("2026-12-23");

export const sampleHolidays: readonly DateHoliday[] = [
  { date: day("2026-12-16"), label: "Company closure" },
  { date: day("2026-12-25"), label: "Christmas Day" },
];

export function isWeekendDay(date: BusinessDate): boolean {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return weekday === 0 || weekday === 6;
}

const rows = ["empty", "filled"] as const;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <DatePicker
        label="Due date"
        description="Week starts on Monday."
        errorMessage="Choose a valid date."
        defaultValue={row === "filled" ? sampleDate : null}
        isInvalid={state === "invalid"}
        isReadOnly={state === "read-only"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function DatePickerStateMatrix() {
  return (
    <StateMatrix
      label="Date picker states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates}
      target="input"
      render={cell}
    />
  );
}

export function DatePickerPage() {
  return (
    <UsagePage
      title="Date picker"
      summary="A segmented date input paired with a Monday-first calendar popover. Values are BusinessDate (YYYY-MM-DD), never Date or Instant."
      links="Linear ENG-006 §6, §8, §19.4, §19.7 · DOM-006 · ADR-013 · PLT-99"
      purposeNote="Use Date picker for business dates such as due dates, start dates, and time-entry dates (DOM-006). Bad date strings never throw during render."
      purpose={
        <FieldFrame>
          <DatePicker
            label="Due date"
            description="Enter day, month, and year or open the calendar."
            defaultValue={sampleDate}
            holidays={sampleHolidays}
            isNonWorkingDay={isWeekendDay}
          />
        </FieldFrame>
      }
      anatomy={[
        [
          "Field label",
          "Shared Label above the control, required for accessible naming.",
        ],
        [
          "Segmented input",
          "Locale-ordered day, month, and year segments inside the shared .vps-control box.",
        ],
        [
          "Calendar trigger",
          "Icon button at the inline end that toggles the non-modal calendar popover.",
        ],
        [
          "Calendar grid",
          "Monday-first grid with today outline, holiday dots, non-working marks, and unavailable strikethrough.",
        ],
      ]}
      variantsNote="Medium and small density sizes, plus min/max bounds and unavailable dates."
      variants={
        <SpecimenRow label="variants">
          <FieldFrame>
            <DatePicker label="Medium (default)" size="md" defaultValue={sampleDate} />
          </FieldFrame>
          <FieldFrame>
            <DatePicker label="Small density" size="sm" defaultValue={sampleDate} />
          </FieldFrame>
          <FieldFrame>
            <DatePicker
              label="Bounded & unavailable"
              minValue={sampleMinDate}
              maxValue={sampleMaxDate}
              isDateUnavailable={isWeekendDay}
              description="Weekdays between 7 and 23 Dec."
            />
          </FieldFrame>
        </SpecimenRow>
      }
      statesNote="Empty and filled across default, hover, focus-visible, invalid, read-only, and disabled."
      states={<DatePickerStateMatrix />}
      keyboard={[
        [
          "Digits",
          "Fill the date part by part. The date is reported when it is whole, not for a half-typed year.",
        ],
        [
          "Backspace",
          "Clears a part. A field that is left with a part missing reports null.",
        ],
        ["Tab", "Moves focus through the date segments and the calendar trigger button."],
        [
          "ArrowLeft, ArrowRight",
          "Moves between day, month, and year segments, or days in the calendar.",
        ],
        [
          "ArrowUp, ArrowDown",
          "Increments or decrements the focused segment, or moves by week in the calendar.",
        ],
        [
          "PageUp, PageDown",
          "Moves the calendar by one month (hold Shift for one year).",
        ],
        ["Home, End", "Jumps to the start or end of the current Monday-first week."],
        ["Escape", "Closes the calendar popover and returns focus to the trigger."],
      ]}
      accessibility={[
        "A year of fewer than four digits is an error in words when the field is left: 'Enter a year with four digits.'",
        "Week starts explicitly on Monday (firstDayOfWeek='mon') regardless of locale default.",
        "Holidays and non-working days use a non-colour cue (filled dot or hollow square).",
        "Screen reader: holiday cells append the holiday name and 'holiday' to the computed date label (e.g. 'Friday, 25 December 2026, Christmas Day, holiday', falling back to 'holiday' when unnamed); non-working days append 'non-working day'; unavailable dates append 'unavailable' with aria-disabled='true'.",
        "Unavailable dates use strikethrough and aria-disabled, preventing selection.",
        "Popover closes automatically when a modal Dialog opens above it.",
      ]}
      doItems={[
        "Pass BusinessDate (YYYY-MM-DD) values from parseBusinessDate.",
        "Provide holidays and isNonWorkingDay when scheduling against working calendars.",
        "Use minValue and maxValue to constrain valid planning windows.",
      ]}
      dontItems={[
        "Do not pass raw Date objects or UTC timestamps; DatePicker operates on calendar dates only.",
        "Do not omit label; every field requires an accessible name.",
      ]}
      stylesheets={[
        stylesheetOf("Field"),
        stylesheetOf("Popover"),
        stylesheetOf("DatePicker"),
      ]}
    />
  );
}
