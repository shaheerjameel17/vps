// The public types of the timeline (Linear ENG-006 §19.7, §23.1; PLT-128, PLT-139).
import type { ReactNode } from "react";
import type { BusinessDate, DayMark, Key } from "../../types";
import type { TimelineScale } from "../dateScale";
import type { LabelChipColor } from "../LabelChip";
import type { TooltipRow } from "../Tooltip";

/**
 * What a bar stands for. `committed` is solid, `tentative` is hatched, `unfilled` is dashed
 * (work nobody is staffed for), `free` is dotted (room on the bench), and `over` is a time over
 * capacity: its `label` says by how much, "+8 h".
 */
export type TimelineBarKind = "committed" | "tentative" | "unfilled" | "free" | "over";

export interface TimelineBar {
  /** Unique in the timeline. */
  id: Key;
  /** What the bar is, on or beside it: a project's name or key, a deliverable. */
  label: string;
  startDate: BusinessDate;
  /** The last day, included. */
  endDate: BusinessDate;
  kind?: TimelineBarKind;
  /** The project's categorical colour. Neutral unless set, and never the only sign. */
  color?: LabelChipColor;
  /** An `over` that somebody has accepted. */
  isAcknowledged?: boolean;
  /** More rows for the card that opens on hover and focus: "Load", "80%". */
  details?: readonly TooltipRow[];
}

export interface TimelineMarker {
  /** Unique in the timeline. */
  id: Key;
  /** `milestone` is a diamond and `due` is a clock. */
  kind: "milestone" | "due";
  label: string;
  date: BusinessDate;
  details?: readonly TooltipRow[];
}

export interface TimelineRow {
  /** Unique in the timeline. */
  id: Key;
  /** Who or what the row is: a person, a project, a deliverable, a need. */
  label: string;
  /** A second line under the label: a role, "32 h a week". */
  description?: string;
  /** An `Avatar` or an `Icon` before the label. It is decoration: the label names the row. */
  leading?: ReactNode;
  bars?: readonly TimelineBar[];
  markers?: readonly TimelineMarker[];
  /** Days off in this row only, such as a person's leave. */
  closedDays?: readonly DayMark[];
}

export interface TimelineGroup {
  id: Key;
  label: string;
  rows: readonly TimelineRow[];
}

/** The words of the timeline, to translate or change them. */
export interface TimelineLabels {
  dates: string;
  status: string;
  today: string;
  tentative: string;
  unfilled: string;
  free: string;
  over: string;
  acknowledged: string;
  milestone: string;
  due: string;
  emptyTitle: string;
  emptyDescription: string;
}

export const defaultTimelineLabels: TimelineLabels = {
  dates: "Dates",
  status: "Status",
  today: "Today",
  tentative: "Tentative",
  unfilled: "Unfilled",
  free: "Free",
  over: "Over capacity",
  acknowledged: "Acknowledged",
  milestone: "Milestone",
  due: "Due",
  emptyTitle: "Nothing on the timeline",
  emptyDescription: "Work appears here once it has dates.",
};

export interface TimelineProps {
  /** Names the timeline for assistive technology: "Northwind Portal plan". Required. */
  "aria-label": string;
  /** The first day shown. The timeline starts on the Monday of its week. */
  startDate: BusinessDate;
  /** The last day shown. The timeline ends on the Sunday of its week. */
  endDate: BusinessDate;
  /** How close the dates are: a week is a whole column, half of one or a quarter of one. */
  scale?: TimelineScale;
  /** Rows without a group. */
  rows?: readonly TimelineRow[];
  /** Rows under a heading each, after any `rows`. */
  groups?: readonly TimelineGroup[];
  /** The heading over the row labels: "Person", "Deliverable". */
  rowLabel: string;
  /** Days nobody works, such as public holidays. Weekends take no room. */
  closedDays?: readonly DayMark[];
  /** Hears the bar or marker that was pressed, or Enter on it, and the row it is in. */
  onAction?: (key: Key, rowKey: Key) => void;
  /** Hears the row whose label was pressed, or Enter on the row. */
  onRowAction?: (rowKey: Key) => void;
  /** Hears the row that holds focus, itself or one of its bars, or `null` when focus leaves. */
  onFocusedKeyChange?: (rowKey: Key | null) => void;
  /** Shows skeleton rows while the first data loads. */
  isPending?: boolean;
  /** What is loading, as it reads after "Loading": "allocations". */
  loadingLabel?: string;
  loadingRowCount?: number;
  /** What to show when there are no rows. */
  renderEmptyState?: () => ReactNode;
  labels?: Partial<TimelineLabels>;
}
