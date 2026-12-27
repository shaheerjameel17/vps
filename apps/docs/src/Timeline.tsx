// Patterns / Timeline (Linear ENG-006 §3.3, §23.1; PLT-128, PLT-139). Fictional people and
// projects. The page's two examples are the two uses: a project's plan, and who does what.
import {
  Avatar,
  size,
  Timeline,
  type DayMark,
  type TimelineBar,
  type TimelineGroup,
  type TimelineProps,
  type TimelineRow,
} from "@vps/ui";
import type { ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { day } from "./day";

export const timelineStart = day("2026-11-30");
export const timelineEnd = day("2027-02-28");

/** The day that is `offset` days after Monday 30 November 2026. */
const after = (offset: number) =>
  day(new Date(Date.UTC(2026, 10, 30 + offset)).toISOString().slice(0, 10));

export const publicHolidays: readonly DayMark[] = [
  { date: day("2026-12-25"), label: "Public holiday" },
  { date: day("2027-01-01"), label: "Public holiday" },
];

export const planGroups: readonly TimelineGroup[] = [
  {
    id: "discover",
    label: "Discovery",
    rows: [
      {
        id: "audit",
        label: "Content audit",
        bars: [
          {
            id: "audit-bar",
            label: "Content audit",
            startDate: day("2026-11-23"),
            endDate: day("2026-12-11"),
          },
        ],
        markers: [
          { id: "audit-due", kind: "due", label: "Report", date: day("2026-12-11") },
        ],
      },
      {
        id: "research",
        label: "Customer interviews",
        bars: [
          {
            id: "research-bar",
            label: "Customer interviews",
            startDate: day("2026-12-07"),
            endDate: day("2027-01-08"),
          },
        ],
      },
    ],
  },
  {
    id: "build",
    label: "Build",
    rows: [
      {
        id: "portal",
        label: "Client portal",
        description: "Not staffed after 22 January",
        bars: [
          {
            id: "portal-bar",
            label: "Client portal",
            startDate: day("2026-12-21"),
            endDate: day("2027-01-22"),
          },
          {
            id: "portal-gap",
            kind: "unfilled",
            label: "60 h unstaffed",
            startDate: day("2027-01-25"),
            endDate: day("2027-02-19"),
            details: [{ label: "Estimate left", value: "60 h" }],
          },
        ],
        markers: [
          { id: "beta", kind: "milestone", label: "Beta", date: day("2027-02-19") },
        ],
      },
      {
        id: "handover",
        label: "Handover",
        bars: [
          {
            id: "handover-bar",
            label: "Handover",
            startDate: day("2027-02-22"),
            endDate: day("2027-02-24"),
          },
        ],
      },
      { id: "training", label: "Training material" },
    ],
  },
];

const person = (name: string) => <Avatar name={name} size="sm" decorative />;

export const allocationGroups: readonly TimelineGroup[] = [
  {
    id: "design",
    label: "Design",
    rows: [
      {
        id: "p-amina",
        label: "Amina Farooq",
        description: "Product designer",
        leading: person("Amina Farooq"),
        closedDays: [21, 22, 23, 24].map((date) => ({
          date: day(`2026-12-${date}`),
          label: "Annual leave",
        })),
        bars: [
          {
            id: "amina-nwh",
            label: "Northwind Portal",
            color: "1",
            startDate: day("2026-12-01"),
            endDate: day("2026-12-18"),
            details: [{ label: "Load", value: "80%" }],
          },
          {
            id: "amina-brt",
            label: "Brightline Web",
            color: "7",
            kind: "tentative",
            startDate: day("2026-12-14"),
            endDate: day("2027-01-15"),
            details: [{ label: "Load", value: "50%" }],
          },
          {
            id: "amina-over",
            label: "+12 h",
            kind: "over",
            startDate: day("2026-12-14"),
            endDate: day("2026-12-18"),
          },
          {
            id: "amina-free",
            label: "Free 32 h a week",
            kind: "free",
            startDate: day("2027-01-18"),
            endDate: day("2027-02-28"),
          },
        ],
      },
      {
        id: "p-bilal",
        label: "Bilal Ahmed",
        description: "Design lead",
        leading: person("Bilal Ahmed"),
        bars: [
          {
            id: "bilal-hbr",
            label: "Harbour audit",
            color: "8",
            startDate: day("2026-11-16"),
            endDate: day("2027-01-29"),
          },
          {
            id: "bilal-over",
            label: "+6 h",
            kind: "over",
            isAcknowledged: true,
            startDate: day("2027-01-11"),
            endDate: day("2027-01-22"),
          },
        ],
        markers: [
          {
            id: "hbr-signoff",
            kind: "milestone",
            label: "Sign-off",
            date: day("2027-01-29"),
          },
        ],
      },
    ],
  },
  {
    id: "needs",
    label: "Needs",
    rows: [
      {
        id: "need-dev",
        label: "Front-end developer",
        description: "Brightline Web",
        leading: <Avatar name="Unfilled" size="sm" decorative isUnfilled />,
        bars: [
          {
            id: "need-dev-bar",
            label: "Brightline Web 40 h",
            kind: "unfilled",
            startDate: day("2027-01-04"),
            endDate: day("2027-02-12"),
          },
        ],
      },
    ],
  },
];

/** `count` deliverables in phases of ten, one bar each. */
export function manyDeliverables(count: number): TimelineGroup[] {
  const inPhase = 10;
  return Array.from({ length: count / inPhase }, (_, phase) => ({
    id: `phase-${phase + 1}`,
    label: `Phase ${phase + 1}`,
    rows: Array.from({ length: inPhase }, (__, index): TimelineRow => {
      const number = phase * inPhase + index + 1;
      const start = (number * 5) % 70;
      return {
        id: `d${number}`,
        label: `Deliverable ${number}`,
        bars: [
          {
            id: `d${number}-bar`,
            label: `Deliverable ${number}`,
            startDate: after(start),
            endDate: after(start + 11 + (number % 3) * 7),
          },
        ],
      };
    }),
  }));
}

const projects = [
  ["Northwind Portal", "1"],
  ["Brightline Web", "7"],
  ["Harbour audit", "8"],
  ["Cedar rollout", "3"],
] as const;
const firstNames = ["Amina", "Bilal", "Chloe", "Daniel", "Elif"];
const lastNames = ["Farooq", "Ahmed", "Martin", "Okafor", "Demir"];

/** `count` people with four bars each, some tentative and some over capacity. */
export function manyPeople(count: number): TimelineRow[] {
  return Array.from({ length: count }, (_, index) => {
    const name = `${firstNames[index % 5]} ${lastNames[Math.floor(index / 5) % 5]} ${index + 1}`;
    const bars = [0, 1, 2].map((slot): TimelineBar => {
      const [label, color] = projects[(index + slot) % projects.length] ?? projects[0];
      return {
        id: `r${index + 1}-${slot + 1}`,
        label,
        color,
        kind: (index + slot) % 4 === 3 ? "tentative" : "committed",
        startDate: after(slot * 28 + (index % 3) * 7),
        endDate: after(slot * 28 + (index % 3) * 7 + 18),
      };
    });
    return {
      id: `r${index + 1}`,
      label: name,
      leading: person(name),
      bars: [
        ...bars,
        index % 5 === 0
          ? {
              id: `r${index + 1}-4`,
              label: "+8 h",
              kind: "over",
              startDate: after(28),
              endDate: after(39),
            }
          : {
              id: `r${index + 1}-4`,
              label: "Free",
              kind: "free",
              startDate: after(77),
              endDate: after(90),
            },
      ],
    };
  });
}

const shared = {
  startDate: timelineStart,
  endDate: timelineEnd,
  closedDays: publicHolidays,
} satisfies Partial<TimelineProps>;

export function PlanTimeline(props: Partial<TimelineProps>) {
  return (
    <Timeline
      {...shared}
      aria-label="Northwind Portal plan"
      rowLabel="Deliverable"
      groups={planGroups}
      {...props}
    />
  );
}

export function AllocationTimeline(props: Partial<TimelineProps>) {
  return (
    <Timeline
      {...shared}
      aria-label="Allocations"
      rowLabel="Person"
      groups={allocationGroups}
      {...props}
    />
  );
}

/** A frame with a height, so that the timeline scrolls inside it under its own header. */
export function TimelineFrame({ children }: { children: ReactNode }) {
  return <div style={{ blockSize: size.overlay["dialog-sm"] }}>{children}</div>;
}

export function TimelinePage() {
  return (
    <UsagePage
      title="Timeline"
      summary="Rows of dated bars on a scale of weeks, months or quarters. One component shows a project's plan and a team's allocations. It is read-only: dates change on the object itself."
      links="Linear ENG-006 §3.3, §23.1 · DOM-007 · PLT-128 · PLT-139"
      purposeNote="A project's plan: phases, their deliverables, a milestone and a due date, and the work nobody is staffed for."
      purpose={<PlanTimeline />}
      anatomy={[
        [
          "Header",
          "Months over weeks, or quarters over months, with today marked. A month with too little in view for its label says its short name, or nothing.",
        ],
        ["Group", "A heading with the number of its rows: a phase, a team."],
        [
          "Row",
          "A label that stays in view, with an optional icon or avatar and second line.",
        ],
        [
          "Bar",
          "From the first day to the last, both included. Its label is on it, or beside it when it is short. Bars that overlap stack.",
        ],
        [
          "Marker",
          "A diamond for a milestone and a clock for a due date, with its label.",
        ],
        [
          "Closed days",
          "Shaded. Holidays run through every row; a person's leave is in their row. Weekends take no room, because a week is five working days wide (§5).",
        ],
        [
          "Card",
          "On hover and on focus: the dates, the status and what else the app passes.",
        ],
      ]}
      variantsNote="Allocations use the same bars. The kinds differ by pattern and outline, not only by colour: solid, hatched (tentative), dashed (unfilled), dotted (free), and an icon with the hours for over capacity."
      variants={
        <>
          <SpecimenRow label="week">
            <TimelineFrame>
              <AllocationTimeline />
            </TimelineFrame>
          </SpecimenRow>
          <SpecimenRow label="month">
            <AllocationTimeline scale="month" />
          </SpecimenRow>
          <SpecimenRow label="quarter">
            <AllocationTimeline scale="quarter" endDate={day("2027-08-31")} />
          </SpecimenRow>
        </>
      }
      statesNote="Skeleton rows while the data loads, and an empty state without rows."
      states={
        <>
          <SpecimenRow label="loading">
            <PlanTimeline isPending loadingRowCount={3} />
          </SpecimenRow>
          <SpecimenRow label="empty">
            <PlanTimeline groups={[]} />
          </SpecimenRow>
        </>
      }
      keyboard={[
        [
          "Tab",
          "Moves into the timeline, to the row or bar that had focus last, and out.",
        ],
        ["Arrow Down, Up, J, K", "Move from row to row, through the groups."],
        [
          "Arrow Right, Left",
          "Move from the row to its bars and markers, in date order.",
        ],
        [
          "Home, End",
          "The first and last row or, on a bar, the first and last bar of the row.",
        ],
        ["Page Down, Page Up", "Move ten rows."],
        ["Enter, Space", "Open the row or the bar, if the app handles it."],
        ["Escape", "Closes the card."],
      ]}
      accessibility={[
        "The timeline is a grid. A row is named by its label and described by its bars, markers and days off, so it can be understood without going through them.",
        "Each bar says its label, its dates and its status: 'Brightline Web, Dates 14 Dec to 15 Jan, Status Tentative, Load 50%'.",
        "The card repeats what the bar says, so nothing depends on hovering.",
        "The focused row's outline is on its label, which stays in view when the dates scroll.",
      ]}
      doItems={[
        "Put the project's name or key on each coloured bar.",
        "Say in the label how much a person is over: '+12 h'.",
        "Handle the date range, the scale and the paging in the view's toolbar.",
      ]}
      dontItems={[
        "Do not let a drag change a date: the timeline is for reading.",
        "Do not use it for load per week. The Planner grid shows that.",
      ]}
      stylesheets={[stylesheetOf("Timeline")]}
    />
  );
}
