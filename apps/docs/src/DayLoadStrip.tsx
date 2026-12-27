// Components / Day load strip (Linear ENG-006 §23.2; PLT-140). Fictional people and projects.
import {
  DayLoadStrip,
  parseBusinessDate,
  size,
  space,
  type BusinessDate,
  type DayLoad,
  type DayLoadProject,
} from "@vps/ui";
import type { ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";

const hour = 60;
const workday = 8 * hour;

export const stripProjects: readonly DayLoadProject[] = [
  { id: "nwh", name: "Northwind Portal", color: "1" },
  { id: "brt", name: "Brightline Web", color: "7" },
  { id: "hbr", name: "Harbour audit", color: "8", isNew: true },
];

const closedDays: Readonly<Record<string, string>> = {
  "2026-12-24": "Annual leave",
  "2026-12-25": "Public holiday",
  "2027-01-01": "Public holiday",
};

/** `weeks` weeks of days from Monday 14 December 2026, with a pattern of load. */
export function stripDays(weeks: number): DayLoad[] {
  const daysInWeek = 7;
  const workingDays = 5;
  return Array.from({ length: weeks * daysInWeek }, (_, index) => {
    const date = new Date(Date.UTC(2026, 11, 14 + index)).toISOString().slice(0, 10);
    const weekday = index % daysInWeek;
    const closedLabel = closedDays[date];
    const isClosed = weekday >= workingDays || closedLabel !== undefined;
    return {
      date: parseBusinessDate(date) as BusinessDate,
      capacityMinutes: isClosed ? 0 : workday,
      closedLabel,
      minutes: isClosed
        ? {}
        : {
            nwh: (weekday < 3 ? 4 : 2) * hour,
            brt: (index % 4) * hour,
            hbr: weekday > 0 ? 3 * hour : 0,
          },
    };
  });
}

/** As wide as the content of a `lg` dialog. */
export function StripFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        maxInlineSize: `calc(${size.overlay["dialog-lg"]} - ${space["24"]} * 2)`,
      }}
    >
      {children}
    </div>
  );
}

export function DayLoadStripPage() {
  return (
    <UsagePage
      title="Day load strip"
      summary="A person's load for each day against what they can take, stacked by project, with the allocation being added marked. It shows overbooking before it is created."
      links="Linear ENG-006 §3.3, §8, §23.2 · DOM-007 · PLT-140"
      purposeNote="Two weeks in the Allocate dialog: the new allocation goes over on some days, one day is leave and one is a public holiday."
      purpose={
        <StripFrame>
          <DayLoadStrip
            aria-label="Bilal Ahmed, 14 to 27 December"
            days={stripDays(2)}
            projects={stripProjects}
          />
        </StripFrame>
      }
      anatomy={[
        [
          "Day",
          "One column. The narrow weekday is under each, and the date under the first day of each week.",
        ],
        [
          "Part",
          "The minutes of one project, tinted in its colour. The new allocation is solid and on top.",
        ],
        ["Capacity line", "What the person can take that day. Closed days have no line."],
        [
          "Over capacity",
          "An alert icon over the day, and a line of text that names each day and by how much.",
        ],
        ["Legend", "Each project by name, because colour never stands alone (§3.3)."],
      ]}
      variantsNote="Six weeks fit the same width: the columns are narrower and the text stays the same."
      variants={
        <StripFrame>
          <DayLoadStrip
            aria-label="Bilal Ahmed, 14 December to 24 January"
            days={stripDays(6)}
            projects={stripProjects}
          />
        </StripFrame>
      }
      statesNote="It has no interactive states. Without a day over capacity there is no line of text about it."
      states={
        <StripFrame>
          <DayLoadStrip
            aria-label="Bilal Ahmed, without the new allocation"
            days={stripDays(2)}
            projects={stripProjects.filter((project) => !project.isNew)}
          />
        </StripFrame>
      }
      keyboard={[["None", "The strip is read, not operated, so it is not a tab stop."]]}
      accessibility={[
        "The strip is a named group. A list says every day in words: 'Thu 17 Dec: 8 h of 8 h, Northwind Portal 2 h, Brightline Web 3 h, Harbour audit (new) 3 h'. The drawing is hidden from assistive technology.",
        "Over capacity is an icon and text as well as a height. The new allocation is solid where the others are tinted, and the legend says new.",
        "The capacity line, the outlines and the icons hold 3:1 in both themes.",
      ]}
      doItems={[
        "Pass net capacity: leave and holidays already taken off.",
        "Say in the name who it is about and which days.",
        "Keep a project's colour the same as on its other screens.",
      ]}
      dontItems={[
        "Do not use it in place of the Planner grid, which is weekly and for many people.",
        "Do not leave the days over capacity to the strip alone when saving is blocked: say why next to the button.",
      ]}
      stylesheets={[stylesheetOf("DayLoadStrip")]}
    />
  );
}
