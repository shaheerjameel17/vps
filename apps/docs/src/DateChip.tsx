// Components / Date chip (PLT-61; finding PLT-32).
import { day } from "./day";
import {
  DateChip,
  dateChipSoonDays,
  dateChipTones,
  type BusinessDate,
  type DateChipTone,
} from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  chipStates,
  SimpleTable,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";

/** Docs fix today, so the tones on the page do not change with the day it is opened. */
export const docsToday = day("2026-12-09");

/** A due date for each tone, counted from `docsToday`. */
export const dueDates: Record<DateChipTone, BusinessDate> = {
  overdue: day("2026-12-05"),
  soon: day("2026-12-11"),
  default: day("2026-12-24"),
};

const noop = () => undefined;

function cell(row: string, state: MatrixState) {
  return (
    <DateChip
      date={dueDates[row as DateChipTone]}
      today={docsToday}
      onPress={noop}
      isDisabled={state === "disabled"}
    />
  );
}

export function DateChipStateMatrix() {
  return (
    <StateMatrix
      label="Date chip states"
      rows={dateChipTones}
      rowHeading="Tone"
      states={chipStates}
      render={cell}
    />
  );
}

/** What a server sent in place of a day. The chip says so instead of failing. */
export function NoDateChip() {
  return <DateChip date={"2026-02-30" as BusinessDate} today={docsToday} />;
}

export function DateChipPage() {
  return (
    <UsagePage
      title="Date chip"
      summary="A due date as an outlined pill with a calendar glyph. Its tone, quiet, soon or overdue, comes from the date and today's date."
      links="Linear ENG-006 §3.2, §6, §8, §16 item 5 · PLT-32 · ADR-013"
      purposeNote="Use a date chip for a due date in a row, a card or a property. Created and updated dates are plain muted text, not a chip."
      purpose={
        <>
          <DateChip date={dueDates.overdue} today={docsToday} />
          <DateChip date={dueDates.soon} today={docsToday} />
          <DateChip date={dueDates.default} today={docsToday} />
        </>
      }
      anatomy={[
        ["Pill", "An outlined pill at size.control.sm with the pill radius."],
        [
          "Glyph",
          "14 px, in the tone's icon colour, and it follows the tone: Calendar for default, AlarmClock for soon, CircleAlert for overdue.",
        ],
        [
          "Date",
          "Day and month, such as 12 Dec, and the year when it is not this year. A time element carries the full date.",
        ],
        [
          "Accessible name",
          "One hidden string for assistive technology, such as Due 12 Dec, overdue. The drawn chip is hidden from it.",
        ],
      ]}
      variantsNote={`Tones: default, soon (from today up to ${dateChipSoonDays} days ahead) and overdue (before today). Static by default, and a button when it is given onPress. A value that is not a day reads No date, muted and with no tone.`}
      variants={
        <>
          <SpecimenRow label="default">
            <DateChip date={dueDates.default} today={docsToday} />
          </SpecimenRow>
          <SpecimenRow label="soon">
            <DateChip date={dueDates.soon} today={docsToday} />
          </SpecimenRow>
          <SpecimenRow label="overdue">
            <DateChip date={dueDates.overdue} today={docsToday} />
          </SpecimenRow>
          <SpecimenRow label="other year">
            <DateChip date={day("2027-01-15")} today={docsToday} />
          </SpecimenRow>
          <SpecimenRow label="no date">
            <NoDateChip />
          </SpecimenRow>
          <SpecimenRow label="button">
            <DateChip date={dueDates.overdue} today={docsToday} onPress={noop} />
          </SpecimenRow>
          <SimpleTable
            label="Tone boundaries"
            columns={["Due date", "Tone", "Accessible name"]}
            rows={[
              ["Before today", "overdue", "Due 5 Dec, overdue"],
              ["Today", "soon", "Due 9 Dec, soon"],
              [`${dateChipSoonDays} days after today`, "soon", "Due 12 Dec, soon"],
              [`${dateChipSoonDays + 1} days after today`, "default", "Due 13 Dec"],
            ]}
          />
        </>
      }
      statesNote="A static chip has no states of its own. A chip given onPress is a button: default, hover, pressed, focus-visible and disabled, in each tone. Hover, pressed and focus-visible are held here for the picture."
      states={<DateChipStateMatrix />}
      keyboard={[
        ["Tab", "Skips a static chip. Moves focus to a chip that has onPress."],
        ["Space or Enter", "Presses a chip that has onPress."],
        ["Shift + Tab", "Moves focus to the previous control."],
      ]}
      accessibility={[
        "The tone is in the accessible name, not only the colour: Due 12 Dec, overdue.",
        "The glyph changes shape with the tone, so a sighted person who cannot tell the hues apart still sees it.",
        "A time element carries the date, so the value is machine readable.",
        "A static chip is text and takes no focus. With onPress it is a real button.",
        "The date holds 4.5:1 and the glyph 3:1 in every tone, in both themes, on every surface.",
        "An interactive chip is at least 24 px tall, and 44 px on touch screens.",
      ]}
      doItems={[
        "Make the due date with parseBusinessDate: a YYYY-MM-DD day with no time.",
        "Pass today in tests and docs, so the tone is the same every day.",
        "Give a chip onPress only when pressing it does something, such as opening a picker.",
      ]}
      dontItems={[
        "Use a chip for created or updated dates; use muted text.",
        "Pass a timestamp; a due date is a day, and the chip reads No date.",
        "Rely on colour to say overdue; the glyph and the accessible name carry it.",
        "Swap the glyph yourself; it follows the tone.",
      ]}
      stylesheets={[stylesheetOf("DateChip")]}
    />
  );
}
