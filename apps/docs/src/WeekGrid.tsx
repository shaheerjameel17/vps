// Patterns / Week grid (Linear ENG-006 §3.3, §23.1; DOM-006, DOM-008; PLT-141). Fictional tasks.
import {
  Clock,
  EmptyState,
  WeekGrid,
  type WeekGridProps,
  type WeekGridRow,
} from "@vps/ui";
import { useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { day } from "./day";

export const weekStart = day("2026-12-07");

const week = (...minutes: number[]) =>
  Object.fromEntries(
    minutes.map((value, index) => [
      `2026-12-${String(7 + index).padStart(2, "0")}`,
      value,
    ]),
  );

/** Eight hours from Monday to Friday. */
export const dayCapacity = week(480, 480, 480, 480, 480, 0, 0);
export const weekCapacity = 2400;

export const openWeek: readonly WeekGridRow[] = [
  {
    id: "w1",
    name: "Reconcile Q3 timesheets",
    description: "Northwind Portal",
    minutes: week(150, 90, 240),
    isToggled: true,
  },
  {
    id: "w2",
    name: "Review the staffing plan",
    description: "Brightline Web",
    minutes: week(330, 240, 120),
    isToggled: true,
  },
  { id: "w3", name: "Team meetings", minutes: week(0, 60, 60), isToggled: false },
];

/** Tuesday is an hour and a half over, and the week two hours. */
export const overWeek: readonly WeekGridRow[] = [
  {
    id: "w1",
    name: "Reconcile Q3 timesheets",
    description: "Northwind Portal",
    minutes: week(480, 570, 480, 480, 480),
    isToggled: true,
  },
  { id: "w3", name: "Team meetings", minutes: week(0, 0, 0, 0, 0, 30), isToggled: false },
];

/** A week that keeps what is typed, as an app would. */
export function DocsWeekGrid({
  rows: initial = openWeek,
  onMinutesChange,
  onToggleChange,
  ...props
}: Partial<WeekGridProps>) {
  const [rows, setRows] = useState(initial);
  const change = (key: string, next: (row: WeekGridRow) => WeekGridRow) =>
    setRows((all) => all.map((row) => (row.id === key ? next(row) : row)));
  return (
    <WeekGrid
      aria-label="Time, 7 to 13 December"
      startDate={weekStart}
      dayCapacity={dayCapacity}
      weekCapacity={weekCapacity}
      toggleLabel="Billable"
      rows={rows}
      onMinutesChange={(key, date, minutes) => {
        onMinutesChange?.(key, date, minutes);
        change(key, (row) => ({
          ...row,
          minutes: { ...row.minutes, [date]: minutes ?? 0 },
        }));
      }}
      onToggleChange={(key, isToggled) => {
        onToggleChange?.(key, isToggled);
        change(key, (row) => ({ ...row, isToggled }));
      }}
      {...props}
    />
  );
}

export function WeekGridPage() {
  return (
    <UsagePage
      title="Week grid"
      summary="A week of time by task or project, typed cell by cell, with totals against capacity. The app saves each change, and passes the time, the capacity and whether the week is approved."
      links="Linear ENG-006 §3.3, §23.1 · DOM-006 · DOM-008 · PLT-141"
      purposeNote="An open week. Type 1:30, 1.5 or 90m, and press Tab for the next day."
      purpose={<DocsWeekGrid />}
      anatomy={[
        ["Row", "A task or project, with an optional second line, and one cell per day."],
        ["Cell", "One duration. It is empty when there is no time that day."],
        ["Totals", "By row, by day and for the week. With a capacity: '7:30 of 8:00'."],
        ["Toggle", "An optional checkbox per row, such as Billable."],
        ["Today", "Its heading is underlined."],
      ]}
      variantsNote="Without capacity the totals stand alone. Without toggleLabel there is no checkbox. One row can be locked by itself."
      variants={
        <SpecimenRow label="plain">
          <DocsWeekGrid
            toggleLabel={undefined}
            dayCapacity={undefined}
            weekCapacity={undefined}
            rows={openWeek.map((row, index) => ({ ...row, isLocked: index === 0 }))}
          />
        </SpecimenRow>
      }
      statesNote="Over capacity has an icon and the time over. A locked week says why. A cell that cannot be read keeps its text, with a message under the grid."
      states={
        <>
          <SpecimenRow label="over capacity">
            <DocsWeekGrid rows={overWeek} />
          </SpecimenRow>
          <SpecimenRow label="locked">
            <DocsWeekGrid isLocked />
          </SpecimenRow>
          <SpecimenRow label="loading">
            <DocsWeekGrid rows={[]} isPending loadingLabel="time" loadingRowCount={3} />
          </SpecimenRow>
          <SpecimenRow label="empty">
            <DocsWeekGrid
              rows={[]}
              renderEmptyState={() => (
                <EmptyState
                  icon={Clock}
                  title="No time in this week"
                  description="Add a task to start."
                />
              )}
            />
          </SpecimenRow>
        </>
      }
      keyboard={[
        [
          "Tab, Shift+Tab",
          "The next or previous day, through the toggle to the next row.",
        ],
        ["Enter, Shift+Enter", "Keeps the text and goes to the row below or above."],
        ["Arrow Down, Arrow Up", "The same day in the next or previous row."],
        [
          "Arrow Right, Arrow Left",
          "The next or previous day, once the caret is at that end of the text or all of it is selected.",
        ],
        ["Escape", "Puts back what the cell had."],
        ["Space", "Turns the toggle on or off."],
      ]}
      accessibility={[
        "It is a table of text fields. Each field is named by its row and its day: 'Team meetings, Tue 8 Dec'.",
        "Totals are read in words: '9 h 30 m of 8 h, 1 h 30 m over'. A change that takes a day over its capacity is announced.",
        "Over capacity is an icon and words, today is an underline, and a locked week is a lock with its reason, so nothing is said by colour alone.",
        "A locked cell is text and not a disabled field, so its contrast stays full.",
      ]}
      doItems={[
        "Save each change when the grid reports it, and pass the new minutes back.",
        "Put the week's name, the paging and Submit in the page around the grid.",
        "Say in labels.locked why the week cannot be changed: 'Approved by Priya Raman'.",
      ]}
      dontItems={[
        "Do not use it to plan people's weeks. The Planner grid shows that.",
        "Do not refuse time over capacity: the grid shows it, and the approver decides.",
      ]}
      stylesheets={[stylesheetOf("WeekGrid")]}
    />
  );
}
