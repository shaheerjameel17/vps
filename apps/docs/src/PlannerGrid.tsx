// Patterns / Planner grid (Linear ENG-006 §3.3, §5, §6, §7, r12/r12a, §19.2, §19.5,
// §19.7; ADR-013; DOM-006, DOM-007; PLT-95). Fictional VPS fixtures only (Vulto Studio,
// W4 capacity 32 h, W5 closed).
import {
  color,
  PlannerGrid,
  radius,
  size,
  space,
  type PlannerRow,
  type PlannerRowGroup,
  type PlannerWeek,
} from "@vps/ui";
import type { ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";
import { day } from "./day";
import { hairline } from "./foundation-page";

export const studioWeeks: readonly PlannerWeek[] = [
  {
    id: "w1",
    startDate: day("2026-12-07"),
    label: "W1",
    rangeLabel: "7–11 Dec",
    capacityMinutes: 2400,
  },
  {
    id: "w2",
    startDate: day("2026-12-14"),
    label: "W2",
    rangeLabel: "14–18 Dec",
    capacityMinutes: 2400,
  },
  {
    id: "w3",
    startDate: day("2026-12-21"),
    label: "W3",
    rangeLabel: "21–25 Dec",
    capacityMinutes: 2400,
  },
  {
    id: "w4",
    startDate: day("2026-12-28"),
    label: "W4",
    rangeLabel: "28 Dec – 1 Jan",
    capacityMinutes: 1920,
    note: "Public holiday — 32 h standard week capacity",
  },
  {
    id: "w5",
    startDate: day("2027-01-04"),
    label: "W5",
    rangeLabel: "4–8 Jan",
    capacityMinutes: 2400,
    isClosed: true,
    note: "Closed week — frozen snapshot (DOM-006)",
  },
  {
    id: "w6",
    startDate: day("2027-01-11"),
    label: "W6",
    rangeLabel: "11–15 Jan",
    capacityMinutes: 2400,
  },
];

export const studioGroups: readonly PlannerRowGroup[] = [
  {
    id: "engineering",
    label: "Vulto Studio — Engineering",
    rows: [
      {
        id: "bilal-ahmed",
        name: "Bilal Ahmed",
        subtitle: "Senior Developer · 40 h",
        cells: {
          w1: {
            committedMinutes: 2400,
            allocations: [
              {
                id: "a1",
                project: "Northwind Portal",
                projectKey: "NWH-PORTAL",
                minutes: 2400,
                color: "1",
              },
            ],
          },
          w2: {
            committedMinutes: 3000,
            allocations: [
              {
                id: "a2",
                project: "Northwind Portal",
                projectKey: "NWH-PORTAL",
                minutes: 1800,
                color: "1",
              },
              {
                id: "a3",
                project: "Brightline Web",
                projectKey: "BRT-WEB",
                minutes: 1200,
                color: "7",
              },
            ],
            note: "Overallocated by 10 h — awaiting resource manager acknowledgement",
          },
          w3: {
            committedMinutes: 2880,
            isAcknowledged: true,
            allocations: [
              {
                id: "a4",
                project: "Northwind Portal",
                projectKey: "NWH-PORTAL",
                minutes: 1920,
                color: "1",
              },
              {
                id: "a5",
                project: "Brightline Web",
                projectKey: "BRT-WEB",
                minutes: 960,
                color: "7",
              },
            ],
            note: "Overallocation acknowledged by Resource Manager",
          },
          w4: {
            committedMinutes: 1632,
            tentativeMinutes: 288,
            allocations: [
              {
                id: "a6",
                project: "Vulto Studio",
                projectKey: "VLT-STD",
                minutes: 1632,
                color: "3",
              },
              {
                id: "a7",
                project: "Markaz ERP",
                projectKey: "MRK-ERP",
                minutes: 288,
                isTentative: true,
                color: "8",
              },
            ],
          },
          w5: {
            committedMinutes: 1920,
            allocations: [
              {
                id: "a8",
                project: "Northwind Portal",
                projectKey: "NWH-PORTAL",
                minutes: 1920,
                color: "1",
              },
            ],
          },
          w6: {
            committedMinutes: 960,
            allocations: [
              {
                id: "a9",
                project: "Northwind Portal",
                projectKey: "NWH-PORTAL",
                minutes: 960,
                color: "1",
              },
            ],
          },
        },
      },
      {
        id: "sana-tariq",
        name: "Sana Tariq",
        subtitle: "Frontend Developer · 40 h",
        cells: {
          w1: { committedMinutes: 1680 },
          w2: { committedMinutes: 2160 },
          w3: { committedMinutes: 0, tentativeMinutes: 1200 },
          w4: {
            committedMinutes: 1632,
            allocations: [
              {
                id: "s1",
                project: "Vulto Studio",
                projectKey: "VLT-STD",
                minutes: 1632,
                color: "3",
              },
            ],
          },
          w5: { committedMinutes: 2400 },
          w6: { committedMinutes: 0 },
        },
      },
      {
        id: "unfilled-fe",
        name: "Unfilled: Frontend Developer",
        subtitle: "Staffing need · NWH-PORTAL",
        kind: "unfilled",
        cells: {
          w1: { committedMinutes: 0 },
          w2: { committedMinutes: 0 },
          w3: { committedMinutes: 0, tentativeMinutes: 1920 },
          w4: { committedMinutes: 0, tentativeMinutes: 1536 },
          w5: { committedMinutes: 0 },
          w6: { committedMinutes: 0, tentativeMinutes: 2400 },
        },
      },
    ],
  },
  {
    id: "design",
    label: "Vulto Studio — Design",
    rows: [
      {
        id: "zainab-malik",
        name: "Zainab Malik",
        subtitle: "Product Designer · 40 h",
        cells: {
          w1: { committedMinutes: 960 },
          w2: { committedMinutes: 1920, tentativeMinutes: 480 },
          w3: { committedMinutes: 2400 },
          w4: {
            committedMinutes: 1920,
            allocations: [
              {
                id: "z1",
                project: "Al Noor App",
                projectKey: "ALN-APP",
                minutes: 1920,
                color: "2",
              },
            ],
          },
          w5: { committedMinutes: 1440 },
          w6: { committedMinutes: 1920 },
        },
      },
      {
        id: "omar-farooq",
        name: "Omar Farooq",
        subtitle: "Delivery Lead · 32 h",
        cells: {
          w1: { committedMinutes: 1920, capacityMinutes: 1920 },
          w2: { committedMinutes: 1440, capacityMinutes: 1920 },
          w3: { committedMinutes: 0, capacityMinutes: 1920 },
          w4: { committedMinutes: 1152, capacityMinutes: 1536, tentativeMinutes: 384 },
          w5: { committedMinutes: 1920, capacityMinutes: 1920 },
          w6: { committedMinutes: 960, capacityMinutes: 1920 },
        },
      },
    ],
  },
];

export const stateShowcaseRows: readonly PlannerRow[] = [
  {
    id: "vulto-studio",
    name: "Vulto Studio",
    subtitle: "All cell states across W1–W6",
    kind: "project",
    cells: {
      w1: { committedMinutes: 0 },
      w2: { committedMinutes: 840 },
      w3: { committedMinutes: 2880 },
      w4: {
        committedMinutes: 1632,
        tentativeMinutes: 288,
        allocations: [
          {
            id: "st1",
            project: "Vulto Studio",
            projectKey: "VLT-STD",
            minutes: 1632,
            color: "3",
          },
          {
            id: "st2",
            project: "Markaz ERP",
            projectKey: "MRK-ERP",
            minutes: 288,
            isTentative: true,
            color: "8",
          },
        ],
      },
      w5: { committedMinutes: 1920 },
      w6: { committedMinutes: 2880, isAcknowledged: true },
    },
  },
];

/** A week with a holiday and leave, a calm week with one day over, and an unfilled need. */
export const dayMarkRows: readonly PlannerRow[] = [
  {
    id: "sana-tariq",
    name: "Sana Tariq",
    subtitle: "Frontend Developer · 40 h",
    cells: {
      w1: { committedMinutes: 1680 },
      w2: {
        committedMinutes: 2160,
        overDays: [{ date: day("2026-12-16"), label: "10 h of 8 h" }],
      },
      w3: {
        committedMinutes: 960,
        capacityMinutes: 1440,
        closedDays: [
          { date: day("2026-12-24"), label: "Annual leave" },
          { date: day("2026-12-25"), label: "Public holiday" },
        ],
      },
      w4: {
        committedMinutes: 2160,
        closedDays: [{ date: day("2027-01-01"), label: "Public holiday" }],
        overDays: [
          { date: day("2026-12-29"), label: "9 h of 8 h" },
          { date: day("2026-12-30"), label: "10 h of 8 h" },
        ],
      },
    },
  },
  {
    id: "unfilled-fe",
    name: "Unfilled: Frontend Developer",
    subtitle: "Staffing need · NWH-PORTAL",
    kind: "unfilled",
    cells: {
      w2: { committedMinutes: 960 },
      w3: { committedMinutes: 2250 },
      w4: { committedMinutes: 480 },
    },
  },
];

export function PlannerFrame({
  children,
  dir,
  narrow = false,
}: {
  children: ReactNode;
  dir?: "ltr" | "rtl";
  narrow?: boolean;
}) {
  return (
    <div
      dir={dir}
      style={{
        width: "100%",
        maxWidth: narrow ? size.overlay["dialog-sm"] : undefined,
        padding: space["12"],
        background: color.bg.surface,
        border: hairline,
        borderRadius: radius.panel,
        boxSizing: "border-box",
      }}
    >
      {children}
    </div>
  );
}

export function PlannerGridPage() {
  return (
    <UsagePage
      title="Planner grid"
      summary="Weekly capacity and allocation heat-map grid (people or projects × weeks) using size/cell/week columns, sticky name column and sticky week capacity headers, non-colour cues for tentative, over-capacity, acknowledged and closed weeks, roving keyboard focus, and a non-modal cell detail popover (ENG-006 §6, §7, r12/r12a, §19)."
      links="ENG-006 §3.3, §5, §6, §7, r12/r12a, §19.2, §19.5, §19.7 · ADR-013 · DOM-006 · DOM-007 · PLT-95 · PLT-132 · PLT-150"
      purposeNote="Realistic Vulto Studio fixture: W4 has 32 h capacity (public holiday), W5 is closed (frozen snapshot), Bilal Ahmed is overallocated in W2 and acknowledged in W3, and W4 combines committed and tentative load."
      purpose={
        <PlannerFrame>
          <PlannerGrid
            aria-label="Vulto Studio resource planner"
            weeks={studioWeeks}
            groups={studioGroups}
            showTotals
            showLegend
          />
        </PlannerFrame>
      }
      anatomy={[
        [
          "Sticky name column",
          "First column (role='rowheader') stays visible on horizontal scroll, showing an Avatar (or unfilled staffing-need icon) plus truncated name and optional subtitle.",
        ],
        [
          "Sticky week capacity header",
          "Each week column uses size/cell/week (64 px Comfortable, 56 px Compact) and shows the week label plus capacity (for example W4 · 32 h) or Closed (W5).",
        ],
        [
          "Heat-map cell",
          "Shows committed % of capacity with WCAG AA contrast in both themes, plus non-colour cues: dashed border + diagonal hatch + '+N%' for tentative, 1.5 px danger outline + alert icon for over-capacity, check icon when acknowledged, and muted dashed surface for closed weeks.",
        ],
        [
          "Day marks",
          "closedDays draws a bar at the foot of the cell for each day off, in its place from Monday to Friday. overDays adds the alert icon to a week that is not over as a whole but has a day that is. The app says which days and why.",
        ],
        [
          "Unfilled need",
          "A row of kind unfilled shows the hours that are needed in a dashed cell, not a share of capacity, and stays out of the totals.",
        ],
        [
          "Cell detail popover",
          "Non-modal React Aria Popover opened with Enter, Space, or click; shows committed/tentative/excess hours, project breakdown chips, status label, and optional Allocate action.",
        ],
      ]}
      variantsNote="All cell states in one row (W1 empty, W2 low, W3 over-capacity, W4 committed + tentative at 32 h capacity, W5 closed week, W6 acknowledged over-capacity), day marks with an unfilled need, plus narrow horizontal scroll and skeleton loading."
      variants={
        <div style={{ display: "grid", gap: space["16"] }}>
          <PlannerFrame>
            <PlannerGrid
              aria-label="Planner day marks"
              weeks={studioWeeks}
              rows={dayMarkRows}
              showLegend
            />
          </PlannerFrame>
          <PlannerFrame>
            <PlannerGrid
              aria-label="Planner cell states"
              nameColumnLabel="Project"
              weeks={studioWeeks}
              rows={stateShowcaseRows}
              showLegend
            />
          </PlannerFrame>
          <PlannerFrame narrow>
            <PlannerGrid
              aria-label="Narrow scrollable planner"
              weeks={studioWeeks}
              rows={stateShowcaseRows}
            />
          </PlannerFrame>
        </div>
      }
      statesNote="Loading renders dense skeleton rows (never a spinner) with a polite live-region announcement (ENG-006 §7, §19.4)."
      states={
        <PlannerFrame>
          <PlannerGrid
            aria-label="Loading resource planner"
            weeks={studioWeeks}
            rows={[]}
            isPending
            loadingRowCount={4}
          />
        </PlannerFrame>
      }
      keyboard={[
        [
          "Arrow Left / Right",
          "Moves roving focus one week column in the current row (mirrored automatically in RTL).",
        ],
        [
          "Arrow Up / Down, or K / J",
          "Moves roving focus to the same week column in the adjacent row.",
        ],
        ["Home / End", "Moves focus to the first or last week in the current row."],
        [
          "Ctrl/Cmd + Home / End",
          "Moves focus to the first cell of the first row or the last cell of the last row.",
        ],
        [
          "Page Up / Page Down",
          "Jumps four week columns backward or forward in the current row.",
        ],
        ["X", "Selects the focused cell, or clears it, without opening its details."],
        [
          "Any other letter",
          "Is left for the app: a shortcut such as A or S can act on the focused cell, which does not move.",
        ],
        ["Enter / Space", "Opens the non-modal detail popover for the focused cell."],
        ["Escape", "Closes the detail popover and returns focus to the triggering cell."],
      ]}
      accessibility={[
        "Uses a real ARIA grid (role='grid', role='row', role='columnheader', role='rowheader', role='gridcell') with aria-rowcount, aria-colcount, aria-rowindex, and aria-colindex.",
        "Every heat-map cell exposes its full meaning in aria-label (for example 'Vulto Studio, W4, 85% +15% of 32 h, tentative') so colour is never the only signal.",
        "Closed days and days over capacity are the cell's description, with the reason: 'Closed days: Fri 25 Dec: Public holiday'. The popover lists them too.",
        "Single roving tab stop (tabIndex 0 on the active cell, -1 on all others) with visible inner focus ring and a two-tone selected-cell ring (border.selected + bg.canvas gap) that meets 3:1 across every heat band.",
        "Opening a modal Dialog closes any open cell popover automatically via the shared modal store (ENG-006 §19.4).",
      ]}
      doItems={[
        "Use BusinessDate (YYYY-MM-DD) for week start dates and integer minutes for capacity and allocations (DOM-006, ENG-006 §19.7).",
        "Keep committed % of capacity in the cell and show hour breakdowns inside the cell popover (ENG-006 r12a).",
        "Retain the 1.5 px danger outline when an overallocation is acknowledged, swapping the alert icon to a check (ENG-006 §6, r12).",
      ]}
      dontItems={[
        "Do not rely on colour alone to distinguish tentative, over-capacity, acknowledged, or closed weeks.",
        "Do not render a spinner for a loading grid; use isPending skeleton rows (ENG-006 §7, §19.4).",
      ]}
      stylesheets={[
        stylesheetOf("PlannerGrid"),
        stylesheetOf("Popover"),
        stylesheetOf("Avatar"),
        stylesheetOf("StatusLabel"),
        stylesheetOf("LabelChip"),
        stylesheetOf("Button"),
      ]}
    />
  );
}
