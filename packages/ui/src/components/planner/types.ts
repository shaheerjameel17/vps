// Types, defaults and shared constants for PlannerGrid (Linear ENG-006 §3.3, §7, §19.7;
// DOM-006, DOM-007; PLT-95, PLT-111, A-35).
import type { ReactNode } from "react";
import type { BusinessDate, DayMark, Key } from "../../types";
import type { LabelChipColor } from "../LabelChip";

/** Heat-map band derived from committed % of weekly capacity (ENG-006 §3.3). */
export type PlannerHeatBand = "empty" | "low" | "mid" | "high" | "over";

/** A single weekly column in the Planner grid. */
export interface PlannerWeek {
  /** Stable string id (e.g. "w1", "2026-W50"). */
  id: Key;
  /** Monday business date of the week (`YYYY-MM-DD`, ENG-006 §19.7 / DOM-006). */
  startDate: BusinessDate;
  /** Short column label (e.g. "W1", "W4", "W5"). */
  label: string;
  /** Optional short date range shown in the popover (e.g. "14–18 Dec"). */
  rangeLabel?: string;
  /** Default weekly capacity in integer minutes (DOM-006; e.g. 2400 = 40 h, 1920 = 32 h). */
  capacityMinutes: number;
  /** Closed (frozen historical) week per DOM-006 (e.g. W5 closed). */
  isClosed?: boolean;
  /** Optional note shown in the header and detail popover (e.g. "Public holiday"). */
  note?: string;
}

/** A single project or engagement allocation inside a cell's detail popover. */
export interface PlannerAllocationDetail {
  id: Key;
  /** Project or engagement display name. */
  project: string;
  /** Optional short project key (e.g. "NWH-PORTAL"). */
  projectKey?: string;
  /** Effort in integer minutes for this week (DOM-006). */
  minutes: number;
  /** Tentative allocations are shown with a hatched cue and excluded from conflicts (D-012). */
  isTentative?: boolean;
  /** Optional categorical colour key (1–10) for the project chip. */
  color?: LabelChipColor;
}

/** Cell data for one row in one week. */
export interface PlannerCell {
  /** Committed allocation in integer minutes (determines % of capacity and over band). */
  committedMinutes: number;
  /** Tentative allocation in integer minutes (shown as "+N%" with dashed/hatched cue). */
  tentativeMinutes?: number;
  /** Optional per-row capacity override in integer minutes for this week. */
  capacityMinutes?: number;
  /** Set when a resource manager has acknowledged an overallocation (ENG-006 r12, D-004). */
  isAcknowledged?: boolean;
  /** Optional breakdown shown in the cell's detail popover. */
  allocations?: readonly PlannerAllocationDetail[];
  /** Optional note shown in the cell's detail popover (e.g. approved leave). */
  note?: string;
  /**
   * The days of the week the person does not work: a holiday, leave. The cell marks each day
   * in its place in the week, its description says why, and the popover lists them.
   */
  closedDays?: readonly DayMark[];
  /**
   * The days over capacity (DOM-007 §7). They mark the cell even when the week as a whole is
   * not over, and the popover lists them.
   */
  overDays?: readonly DayMark[];
}

/** A person, project, or unfilled staffing-need row in the Planner grid. */
export interface PlannerRow {
  id: Key;
  /** Person or project name. */
  name: string;
  /** Optional avatar photo URL; falls back to initials when omitted. */
  avatarSrc?: string;
  /** Optional secondary line (e.g. role or standard weekly capacity). */
  subtitle?: string;
  /**
   * Row kind: "person" (default), "project", or "unfilled" (a staffing need). An unfilled row
   * shows the hours that are needed, not a share of capacity.
   */
  kind?: "person" | "project" | "unfilled";
  /** Cell data keyed by `PlannerWeek["id"]`. Missing keys render as empty (0%). */
  cells: Readonly<Record<Key, PlannerCell | undefined>>;
}

/** A named group of rows rendered under a group header bar (ENG-006 §7). */
export interface PlannerRowGroup {
  id: Key;
  label: string;
  rows: readonly PlannerRow[];
}

/** Context passed to `renderCellPopover` when a consumer customises the cell detail popover. */
export interface PlannerCellContext {
  cellKey: Key;
  row: PlannerRow;
  week: PlannerWeek;
  cell: PlannerCell | undefined;
  committedPercent: number;
  tentativePercent: number;
  capacityMinutes: number;
  band: PlannerHeatBand;
  close: () => void;
}

/** Overridable UI and accessible copy for `PlannerGrid` (PLT-111, A-34). */
export interface PlannerGridLabels {
  legendLow: string;
  legendMid: string;
  legendHigh: string;
  legendOver: string;
  legendTentative: string;
  legendAcknowledged: string;
  legendClosed: string;
  legendClosedDay: string;
  legendOverDay: string;
  legendUnfilled: string;
  emptyTitle: string;
  emptyDescription: string;
  statusClosedWeek: string;
  statusOverAcknowledged: string;
  statusOver: string;
  statusTentative: string;
  statusCommittedTentative: string;
  statusCommitted: string;
  statusAvailable: string;
  capacityLabel: string;
  committedLabel: string;
  tentativeLabel: string;
  overCapacityLabel: string;
  tentativeSuffix: string;
  detailsLabel: string;
  emptyText: string;
  noCapacityText: string;
  tentativeText: string;
  overallocatedByText: string;
  acknowledgedText: string;
  closedWeekText: string;
  statusUnfilled: string;
  neededLabel: string;
  neededText: string;
  closedDaysLabel: string;
  overDaysLabel: string;
}

export const defaultPlannerGridLabels: PlannerGridLabels = {
  legendLow: "<50%",
  legendMid: "50–89%",
  legendHigh: "90–100%",
  legendOver: ">100% over",
  legendTentative: "Tentative (+%)",
  legendAcknowledged: "Acknowledged",
  legendClosed: "Closed week",
  legendClosedDay: "Closed day",
  legendOverDay: "Over on a day",
  legendUnfilled: "Unfilled need",
  emptyTitle: "No planner rows",
  emptyDescription: "Add people or projects to see weekly capacity and allocations.",
  statusClosedWeek: "Closed week",
  statusOverAcknowledged: "Overallocated (acknowledged)",
  statusOver: "Overallocated",
  statusTentative: "Tentative",
  statusCommittedTentative: "Committed + tentative",
  statusCommitted: "Committed",
  statusAvailable: "Available",
  capacityLabel: "Capacity",
  committedLabel: "Committed",
  tentativeLabel: "Tentative",
  overCapacityLabel: "Over capacity",
  tentativeSuffix: "(tentative)",
  detailsLabel: "details",
  emptyText: "empty",
  noCapacityText: "no capacity",
  tentativeText: "tentative",
  overallocatedByText: "overallocated by",
  acknowledgedText: "acknowledged",
  closedWeekText: "closed week",
  statusUnfilled: "Unfilled need",
  neededLabel: "Needed",
  neededText: "needed",
  closedDaysLabel: "Closed days",
  overDaysLabel: "Days over capacity",
};

/** Derived whole-minute and display state for a single Planner cell (A-17, A-18). */
export interface DerivedPlannerCell {
  capacityMinutes: number;
  committedMinutes: number;
  tentativeMinutes: number;
  committedPercent: number;
  tentativePercent: number;
  isOver: boolean;
  excessMinutes: number;
  band: PlannerHeatBand;
  isAcknowledged: boolean;
  hasTentative: boolean;
  isPureTentative: boolean;
  hasZeroCapacity: boolean;
  displayValue: string;
  tentativeDisplayValue: string | null;
}

export interface PlannerGridProps {
  /** Accessible name of the grid: "Resource planner". Required. */
  "aria-label": string;
  /** Weekly columns rendered across the horizontal axis. */
  weeks: readonly PlannerWeek[];
  /** Flat list of rows (use either `rows` or `groups`). */
  rows?: readonly PlannerRow[];
  /** Grouped rows with group headers and counts (ENG-006 §7). */
  groups?: readonly PlannerRowGroup[];
  /** Label for the sticky first column header. Defaults to "Person". */
  nameColumnLabel?: string;
  /** Accessible name for the heat-map legend group. Defaults to "Capacity legend". */
  legendLabel?: string;
  /** Short badge label for closed week headers. Defaults to "Closed". */
  closedLabel?: string;
  /** Accessible label for the popover close button. Defaults to "Close details". */
  closeDetailsLabel?: string;
  /** Accessible label for the popover allocations list. Defaults to "Allocations". */
  allocationsLabel?: string;
  /** Optional overrides for remaining UI and accessible strings. */
  labels?: Partial<PlannerGridLabels>;
  /** Controlled selected cell key (`plannerCellKey(rowId, weekId)`), per ENG-006 §19.7. */
  selectedKey?: Key | null;
  /** Uncontrolled initial selected cell key. */
  defaultSelectedKey?: Key | null;
  /** Called when the selected cell changes (§19.7). */
  onSelectionChange?: (key: Key | null) => void;
  /**
   * Hears the key of the cell that holds focus (`plannerCellKey(rowId, weekId)`), or `null`
   * when focus is on a group or a total, or leaves the grid.
   */
  onFocusedKeyChange?: (key: Key | null) => void;
  /** Called when the user triggers the cell popover's primary action (§19.7). */
  onAction?: (key: Key) => void;
  /** Visible label for the popover action button when `onAction` is provided. */
  actionLabel?: string;
  /** Shows a team totals footer row across weeks (ENG-006 §7). */
  showTotals?: boolean;
  /** Label for the totals row header. Defaults to "Total". */
  totalsLabel?: string;
  /** Shows a compact heat-map and state legend above the grid. */
  showLegend?: boolean;
  /** Renders skeleton rows instead of data (ENG-006 §7, §19.4: skeleton, never spinner). */
  isPending?: boolean;
  /** Number of skeleton rows while `isPending` is true. */
  loadingRowCount?: number;
  /** Thing being loaded, announced as "Loading <thing>" (e.g. "planner", "people"). */
  loadingLabel?: string;
  /** Custom empty state when there are no rows. */
  renderEmptyState?: () => ReactNode;
  /** Optional custom renderer for the cell detail popover body. */
  renderCellPopover?: (context: PlannerCellContext) => ReactNode;
}

export const focusableInOrder = 0;
export const focusableByScript = -1;
export const firstColIndex = 1;
export const headerRowIndex = 1;
export const weekPageStep = 4;
export const defaultSkeletonRowCount = 5;

export interface IndexedRow {
  row: PlannerRow;
  dataIndex: number;
  navIndex: number;
  ariaRowIndex: number;
}

export interface IndexedSection {
  groupId?: Key;
  groupLabel?: string;
  groupNavIndex?: number;
  groupAriaRowIndex?: number;
  rows: IndexedRow[];
}

export type NavRow =
  | { kind: "group"; navIndex: number; groupKey: Key; ariaRowIndex: number }
  | {
      kind: "data";
      navIndex: number;
      row: PlannerRow;
      dataIndex: number;
      ariaRowIndex: number;
    }
  | { kind: "totals"; navIndex: number; ariaRowIndex: number };

export interface DerivedCellEntry {
  key: Key;
  derived: DerivedPlannerCell;
  accessibleLabel: string;
  /** The hours an unfilled row needs, which it shows in place of a share of capacity. */
  isUnfilled: boolean;
  /** Closed days and days over capacity, in words, or `undefined` when there are none. */
  description?: string;
  /** The working days that are closed, 0 for Monday to 4 for Friday. */
  closedWeekdays: readonly number[];
  hasOverDay: boolean;
}

export interface PlannerWeekTotal {
  week: PlannerWeek;
  committed: number;
  capacity: number;
  percent: number;
  band: PlannerHeatBand;
}
