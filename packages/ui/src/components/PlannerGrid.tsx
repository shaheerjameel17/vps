// Planner grid pattern (Linear ENG-006 §3.3, §5, §6, §7, r12/r12a, §19.2, §19.5, §19.7;
// ADR-013; DOM-006, DOM-007; PLT-95). A real ARIA grid (role="grid") of people or projects
// across weekly columns using `size/cell/week`, with a sticky name column, sticky week
// capacity headers, heat-map cells showing % of capacity, non-colour cues for tentative,
// over-capacity, acknowledged and closed weeks, roving keyboard focus, and a non-modal
// detail popover per cell.
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Dialog as AriaDialog, Popover as AriaPopover } from "react-aria-components";
import { Ban, Calendar, Check, Icon, TriangleAlert, UserPlus, X } from "../icons";
import type { BusinessDate, Key } from "../types";
import { Announcement } from "./Announcement";
import { Avatar } from "./Avatar";
import { Button, IconButton } from "./Button";
import { formatDuration } from "./duration";
import { EmptyState } from "./EmptyState";
import { LabelChip, type LabelChipColor } from "./LabelChip";
import { loadingText } from "./loadingText";
import { useIsModalOpen } from "./modalLayer";
import { popoverOffset } from "./Popover";
import { StatusLabel, type StatusLabelTone } from "./StatusLabel";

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
  /** Row kind: "person" (default), "project", or "unfilled" (staffing need). */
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
}

export const defaultPlannerGridLabels: PlannerGridLabels = {
  legendLow: "<50%",
  legendMid: "50–89%",
  legendHigh: "90–100%",
  legendOver: ">100% over",
  legendTentative: "Tentative (+%)",
  legendAcknowledged: "Acknowledged",
  legendClosed: "Closed week",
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

const focusableInOrder = 0;
const focusableByScript = -1;
const firstColIndex = 1;
const headerRowIndex = 1;
const weekPageStep = 4;
const defaultSkeletonRowCount = 5;
const lowBandThreshold = 50;
const highBandThreshold = 90;
const overBandThreshold = 100;

let cellRenderListener: ((cellKey: Key) => void) | null = null;
/** @internal Test hook for asserting O(1) cell re-render counts on focus moves (A-18). */
export function setPlannerCellRenderListener(
  listener: ((cellKey: Key) => void) | null,
): void {
  cellRenderListener = listener;
}

function toWholeMinutes(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value);
}

/** Builds the canonical string key for a `(rowId, weekId)` cell. */
export function plannerCellKey(rowId: Key, weekId: Key): Key {
  return `${encodeURIComponent(rowId)}:${encodeURIComponent(weekId)}`;
}

/** Extracts `{ rowId, weekId }` from a key built by `plannerCellKey`, or `null` if invalid. */
export function parsePlannerCellKey(key: Key): { rowId: Key; weekId: Key } | null {
  const sep = key.indexOf(":");
  if (sep < 0 || key.indexOf(":", sep + 1) >= 0) return null;
  try {
    return {
      rowId: decodeURIComponent(key.slice(0, sep)),
      weekId: decodeURIComponent(key.slice(sep + 1)),
    };
  } catch {
    return null;
  }
}

/**
 * Formats integer minutes as prose duration per ENG-006 §9 & §19.6 via `formatDuration`
 * (`"0 m"`, `"45 m"`, `"2 h 30 m"`, `"32 h"`). Non-finite or negative input yields `"0 m"`.
 */
export function formatPlannerHours(minutes: number): string {
  return formatDuration(toWholeMinutes(minutes));
}

/** Computes the integer percentage of capacity (`0` when capacity is 0 or input is non-finite). */
export function computePlannerPercent(minutes: number, capacityMinutes: number): number {
  const safeMinutes = toWholeMinutes(minutes);
  const safeCapacity = toWholeMinutes(capacityMinutes);
  if (safeCapacity <= 0 || safeMinutes <= 0) return 0;
  return Math.round((safeMinutes / safeCapacity) * overBandThreshold);
}

/** Maps a committed utilization percentage to its ENG-006 §3.3 heat band. */
export function getPlannerHeatBand(committedPercent: number): PlannerHeatBand {
  if (!Number.isFinite(committedPercent) || committedPercent <= 0) return "empty";
  if (committedPercent < lowBandThreshold) return "low";
  if (committedPercent < highBandThreshold) return "mid";
  if (committedPercent <= overBandThreshold) return "high";
  return "over";
}

/**
 * Single source of truth for cell math (A-17, A-18): sanitises non-finite inputs,
 * decides overallocation from whole minutes (including zero-capacity weeks with work),
 * and produces display text using `formatDuration`.
 */
export function derivePlannerCell(params: {
  committedMinutes: number;
  tentativeMinutes: number;
  capacityMinutes: number;
  isAcknowledged?: boolean;
}): DerivedPlannerCell {
  const committedMinutes = toWholeMinutes(params.committedMinutes);
  const tentativeMinutes = toWholeMinutes(params.tentativeMinutes);
  const capacityMinutes = toWholeMinutes(params.capacityMinutes);
  const hasZeroCapacity = capacityMinutes === 0;
  const committedPercent = computePlannerPercent(committedMinutes, capacityMinutes);
  const tentativePercent = computePlannerPercent(tentativeMinutes, capacityMinutes);
  const isOver = committedMinutes > 0 && committedMinutes > capacityMinutes;
  const excessMinutes = isOver ? committedMinutes - capacityMinutes : 0;
  const band: PlannerHeatBand = isOver ? "over" : getPlannerHeatBand(committedPercent);
  const isAcknowledged = Boolean(band === "over" && params.isAcknowledged);
  const hasTentative = tentativeMinutes > 0;
  const isPureTentative = committedMinutes === 0 && hasTentative;

  let displayValue = "—";
  if (committedMinutes > 0) {
    displayValue = hasZeroCapacity
      ? formatDuration(committedMinutes)
      : `${committedPercent}%`;
  } else if (isPureTentative) {
    displayValue = hasZeroCapacity
      ? `+${formatDuration(tentativeMinutes)}`
      : `+${tentativePercent}%`;
  }

  const tentativeDisplayValue =
    committedMinutes > 0 && hasTentative
      ? hasZeroCapacity
        ? `+${formatDuration(tentativeMinutes)}`
        : `+${tentativePercent}%`
      : null;

  return {
    capacityMinutes,
    committedMinutes,
    tentativeMinutes,
    committedPercent,
    tentativePercent,
    isOver,
    excessMinutes,
    band,
    isAcknowledged,
    hasTentative,
    isPureTentative,
    hasZeroCapacity,
    displayValue,
    tentativeDisplayValue,
  };
}

/**
 * Builds the complete accessible text for a Planner heat-map cell so colour is never the
 * only signal (ENG-006 §8, PLT-95, A-17).
 */
export function formatPlannerCellLabel(params: {
  rowName: string;
  weekLabel: string;
  committedMinutes: number;
  tentativeMinutes: number;
  capacityMinutes: number;
  isClosed: boolean;
  isAcknowledged: boolean;
  labels?: Partial<PlannerGridLabels>;
}): string {
  const {
    rowName,
    weekLabel,
    committedMinutes,
    tentativeMinutes,
    capacityMinutes,
    isClosed,
    isAcknowledged,
    labels,
  } = params;
  const copy = labels
    ? { ...defaultPlannerGridLabels, ...labels }
    : defaultPlannerGridLabels;
  const derived = derivePlannerCell({
    committedMinutes,
    tentativeMinutes,
    capacityMinutes,
    isAcknowledged,
  });
  const capText = formatPlannerHours(derived.capacityMinutes);
  const parts: string[] = [rowName, weekLabel];

  if (derived.hasZeroCapacity) {
    if (derived.committedMinutes === 0 && derived.tentativeMinutes === 0) {
      parts.push(copy.noCapacityText);
      if (!isClosed) parts.push(copy.emptyText);
    } else if (derived.isPureTentative) {
      parts.push(`+${formatDuration(derived.tentativeMinutes)} of ${capText}`);
      parts.push(copy.tentativeText);
    } else if (derived.hasTentative) {
      parts.push(
        `${formatDuration(derived.committedMinutes)} +${formatDuration(derived.tentativeMinutes)} of ${capText}`,
      );
      parts.push(copy.tentativeText);
    } else {
      parts.push(`${formatDuration(derived.committedMinutes)} of ${capText}`);
    }
  } else if (derived.committedMinutes === 0 && derived.tentativeMinutes === 0) {
    parts.push(`0% of ${capText}`);
    if (!isClosed) parts.push(copy.emptyText);
  } else if (derived.isPureTentative) {
    parts.push(`+${derived.tentativePercent}% of ${capText}`);
    parts.push(copy.tentativeText);
  } else if (derived.hasTentative) {
    parts.push(
      `${derived.committedPercent}% +${derived.tentativePercent}% of ${capText}`,
    );
    parts.push(copy.tentativeText);
  } else {
    parts.push(`${derived.committedPercent}% of ${capText}`);
  }

  if (derived.isOver) {
    parts.push(`${copy.overallocatedByText} ${formatDuration(derived.excessMinutes)}`);
    if (derived.isAcknowledged) parts.push(copy.acknowledgedText);
  }

  if (isClosed) {
    parts.push(copy.closedWeekText);
  }

  return parts.join(", ");
}

function resolvePopoverStatus(params: {
  isClosed: boolean;
  band: PlannerHeatBand;
  isAcknowledged: boolean;
  tentativeMinutes: number;
  committedMinutes: number;
  labels: PlannerGridLabels;
}): { tone: StatusLabelTone; label: string } {
  const { isClosed, band, isAcknowledged, tentativeMinutes, committedMinutes, labels } =
    params;
  if (isClosed) return { tone: "neutral", label: labels.statusClosedWeek };
  if (band === "over" && isAcknowledged)
    return { tone: "warning", label: labels.statusOverAcknowledged };
  if (band === "over") return { tone: "danger", label: labels.statusOver };
  if (committedMinutes === 0 && tentativeMinutes > 0)
    return { tone: "info", label: labels.statusTentative };
  if (tentativeMinutes > 0)
    return { tone: "info", label: labels.statusCommittedTentative };
  if (committedMinutes > 0) return { tone: "success", label: labels.statusCommitted };
  return { tone: "neutral", label: labels.statusAvailable };
}

function isRtlElement(element: HTMLElement | null): boolean {
  if (!element) return false;
  const dirAncestor = element.closest("[dir]");
  if (dirAncestor) {
    const dir = dirAncestor.getAttribute("dir")?.toLowerCase();
    if (dir === "rtl") return true;
    if (dir === "ltr") return false;
  }
  if (typeof getComputedStyle === "function") {
    return getComputedStyle(element).direction === "rtl";
  }
  return false;
}

interface IndexedRow {
  row: PlannerRow;
  dataIndex: number;
  navIndex: number;
  ariaRowIndex: number;
}

interface IndexedSection {
  groupId?: Key;
  groupLabel?: string;
  groupNavIndex?: number;
  groupAriaRowIndex?: number;
  rows: IndexedRow[];
}

type NavRow =
  | { kind: "group"; navIndex: number; groupKey: Key; ariaRowIndex: number }
  | {
      kind: "data";
      navIndex: number;
      row: PlannerRow;
      dataIndex: number;
      ariaRowIndex: number;
    }
  | { kind: "totals"; navIndex: number; ariaRowIndex: number };

interface DerivedCellEntry {
  key: Key;
  derived: DerivedPlannerCell;
  accessibleLabel: string;
}

function groupNavKey(groupId: Key): Key {
  return `group:${encodeURIComponent(groupId)}`;
}

function totalNavKey(weekId: Key): Key {
  return `total:${encodeURIComponent(weekId)}`;
}

interface PlannerGridCellProps {
  cellKey: Key;
  navRowIndex: number;
  colIdx: number;
  ariaColIndex: number;
  derived: DerivedPlannerCell;
  accessibleLabel: string;
  isClosed: boolean;
  isFocused: boolean;
  isSelected: boolean;
  isOpen: boolean;
  onCellRef: (key: Key, node: HTMLDivElement | null) => void;
}

const PlannerGridCell = memo(function PlannerGridCell({
  cellKey,
  navRowIndex,
  colIdx,
  ariaColIndex,
  derived,
  accessibleLabel,
  isClosed,
  isFocused,
  isSelected,
  isOpen,
  onCellRef,
}: PlannerGridCellProps) {
  cellRenderListener?.(cellKey);
  const handleRef = useCallback(
    (node: HTMLDivElement | null) => onCellRef(cellKey, node),
    [cellKey, onCellRef],
  );
  const { band, isAcknowledged, hasTentative, isPureTentative } = derived;

  return (
    <div className="vps-planner__cell-slot" role="none">
      <div
        ref={handleRef}
        role="gridcell"
        aria-colindex={ariaColIndex}
        aria-label={accessibleLabel}
        aria-selected={isSelected ? "true" : "false"}
        aria-haspopup="dialog"
        aria-expanded={isOpen ? "true" : "false"}
        tabIndex={isFocused ? focusableInOrder : focusableByScript}
        className="vps-planner__cell"
        data-planner-cell=""
        data-cell-kind="data"
        data-cell-key={cellKey}
        data-nav-row={navRowIndex}
        data-nav-col={colIdx}
        data-band={isPureTentative ? "tentative-only" : band}
        data-tentative={hasTentative ? "true" : undefined}
        data-acknowledged={isAcknowledged ? "true" : undefined}
        data-closed={isClosed ? "true" : undefined}
        data-selected={isSelected ? "true" : undefined}
      >
        <span className="vps-planner__cell-value" aria-hidden="true">
          {band === "over" ? (
            <span className="vps-planner__cell-icon">
              <Icon
                icon={isAcknowledged ? Check : TriangleAlert}
                size="sm"
                color="inherit"
              />
            </span>
          ) : null}
          <span className="vps-planner__cell-pct">{derived.displayValue}</span>
        </span>
        {derived.tentativeDisplayValue ? (
          <span className="vps-planner__cell-tentative" aria-hidden="true">
            {derived.tentativeDisplayValue}
          </span>
        ) : null}
      </div>
    </div>
  );
});

export function PlannerGrid({
  "aria-label": ariaLabel,
  weeks,
  rows,
  groups,
  nameColumnLabel = "Person",
  legendLabel = "Capacity legend",
  closedLabel = "Closed",
  closeDetailsLabel = "Close details",
  allocationsLabel = "Allocations",
  labels,
  selectedKey,
  defaultSelectedKey = null,
  onSelectionChange,
  onAction,
  actionLabel = "Allocate",
  showTotals = false,
  totalsLabel = "Total",
  showLegend = false,
  isPending = false,
  loadingRowCount = defaultSkeletonRowCount,
  loadingLabel = "planner",
  renderEmptyState,
  renderCellPopover,
}: PlannerGridProps) {
  const copy = useMemo(
    () =>
      labels ? { ...defaultPlannerGridLabels, ...labels } : defaultPlannerGridLabels,
    [labels],
  );

  const gridRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<Key, HTMLDivElement>>(new Map());
  const activeTriggerRef = useRef<HTMLDivElement | null>(null);

  const isControlled = selectedKey !== undefined;
  const [uncontrolledSelected, setUncontrolledSelected] = useState<Key | null>(
    defaultSelectedKey,
  );
  const currentSelectedKey = isControlled ? selectedKey : uncontrolledSelected;

  const [openCellKey, setOpenCellKey] = useState<Key | null>(null);
  // null before any user interaction so the initial tab stop respects selectedKey / defaultSelectedKey (A-34).
  const [focusPos, setFocusPos] = useState<{ row: number; col: number } | null>(null);

  // ENG-006 §19.4 overlay rule: opening a modal closes non-modal overlays behind it.
  const isModalOpen = useIsModalOpen();
  useEffect(() => {
    if (isModalOpen && openCellKey !== null) {
      setOpenCellKey(null);
    }
  }, [isModalOpen, openCellKey]);

  const { sections, flatRows, navRows, totalRowCount } = useMemo(() => {
    const builtSections: IndexedSection[] = [];
    const flat: IndexedRow[] = [];
    const nav: NavRow[] = [];
    let ariaRow = headerRowIndex + 1;

    if (groups && groups.length > 0) {
      for (const group of groups) {
        const groupAriaRowIndex = ariaRow;
        const groupNavIndex = nav.length;
        nav.push({
          kind: "group",
          navIndex: groupNavIndex,
          groupKey: groupNavKey(group.id),
          ariaRowIndex: groupAriaRowIndex,
        });
        ariaRow += 1;
        const indexedRows: IndexedRow[] = [];
        for (const row of group.rows) {
          const item: IndexedRow = {
            row,
            dataIndex: flat.length,
            navIndex: nav.length,
            ariaRowIndex: ariaRow,
          };
          flat.push(item);
          indexedRows.push(item);
          nav.push({
            kind: "data",
            navIndex: item.navIndex,
            row,
            dataIndex: item.dataIndex,
            ariaRowIndex: ariaRow,
          });
          ariaRow += 1;
        }
        builtSections.push({
          groupId: group.id,
          groupLabel: group.label,
          groupNavIndex,
          groupAriaRowIndex,
          rows: indexedRows,
        });
      }
    } else if (rows && rows.length > 0) {
      const indexedRows: IndexedRow[] = [];
      for (const row of rows) {
        const item: IndexedRow = {
          row,
          dataIndex: flat.length,
          navIndex: nav.length,
          ariaRowIndex: ariaRow,
        };
        flat.push(item);
        indexedRows.push(item);
        nav.push({
          kind: "data",
          navIndex: item.navIndex,
          row,
          dataIndex: item.dataIndex,
          ariaRowIndex: ariaRow,
        });
        ariaRow += 1;
      }
      builtSections.push({ rows: indexedRows });
    }

    if (showTotals && flat.length > 0) {
      nav.push({
        kind: "totals",
        navIndex: nav.length,
        ariaRowIndex: ariaRow,
      });
      ariaRow += 1;
    }

    const total = ariaRow - 1;
    return {
      sections: builtSections,
      flatRows: flat,
      navRows: nav,
      totalRowCount: total,
    };
  }, [groups, rows, showTotals]);

  const totalColCount = weeks.length + 1;

  // Derive every cell's math and accessible label once per input/labels change (A-17, A-18).
  const derivedGrid = useMemo(() => {
    const byDataIndex: DerivedCellEntry[][] = [];
    for (const { row } of flatRows) {
      const rowEntries: DerivedCellEntry[] = [];
      for (const week of weeks) {
        const key = plannerCellKey(row.id, week.id);
        const cell = row.cells[week.id];
        const capacityMinutes = cell?.capacityMinutes ?? week.capacityMinutes;
        const committedMinutes = cell?.committedMinutes ?? 0;
        const tentativeMinutes = cell?.tentativeMinutes ?? 0;
        const derived = derivePlannerCell({
          committedMinutes,
          tentativeMinutes,
          capacityMinutes,
          isAcknowledged: cell?.isAcknowledged,
        });
        const accessibleLabel = formatPlannerCellLabel({
          rowName: row.name,
          weekLabel: week.label,
          committedMinutes: derived.committedMinutes,
          tentativeMinutes: derived.tentativeMinutes,
          capacityMinutes: derived.capacityMinutes,
          isClosed: Boolean(week.isClosed),
          isAcknowledged: derived.isAcknowledged,
          labels: copy,
        });
        rowEntries.push({ key, derived, accessibleLabel });
      }
      byDataIndex.push(rowEntries);
    }
    return byDataIndex;
  }, [flatRows, weeks, copy]);

  // Fast cell lookup for openCellContext.
  const cellPositionByKey = useMemo(() => {
    const map = new Map<Key, { navIndex: number; dataIndex: number; colIdx: number }>();
    for (const item of flatRows) {
      const rowEntries = derivedGrid[item.dataIndex];
      if (!rowEntries) continue;
      for (let colIdx = 0; colIdx < rowEntries.length; colIdx += 1) {
        const entry = rowEntries[colIdx];
        if (entry) {
          map.set(entry.key, {
            navIndex: item.navIndex,
            dataIndex: item.dataIndex,
            colIdx,
          });
        }
      }
    }
    return map;
  }, [flatRows, derivedGrid]);

  // Resolve initial tab stop from selectedKey / defaultSelectedKey if user hasn't moved focus yet (A-34).
  const activeFocusPos = useMemo(() => {
    if (focusPos !== null) {
      return {
        row: navRows.length > 0 ? Math.min(focusPos.row, navRows.length - 1) : 0,
        col: weeks.length > 0 ? Math.min(focusPos.col, weeks.length - 1) : 0,
      };
    }
    if (currentSelectedKey) {
      const match = cellPositionByKey.get(currentSelectedKey);
      if (match) {
        return { row: match.navIndex, col: match.colIdx };
      }
    }
    // Default initial tab stop: first data row (matches existing expectations when no selection is set).
    const firstData = flatRows[0];
    if (firstData) {
      return { row: firstData.navIndex, col: 0 };
    }
    return { row: 0, col: 0 };
  }, [
    focusPos,
    navRows.length,
    weeks.length,
    currentSelectedKey,
    cellPositionByKey,
    flatRows,
  ]);

  const clampedFocusRow = activeFocusPos.row;
  const clampedFocusCol = activeFocusPos.col;

  // Keep latest activeFocusPos in a ref so delegated callbacks stay stable across focus moves.
  const activeFocusRef = useRef(activeFocusPos);
  activeFocusRef.current = activeFocusPos;

  // Skip setFocusPos when the position is unchanged to prevent duplicate full-grid renders (A-18).
  const updateFocusPos = useCallback((row: number, col: number) => {
    setFocusPos((prev) => {
      const current = prev ?? activeFocusRef.current;
      if (prev !== null && prev.row === row && prev.col === col) return prev;
      if (prev === null && current.row === row && current.col === col) return prev;
      return { row, col };
    });
  }, []);

  const selectCell = useCallback(
    (key: Key | null) => {
      if (!isControlled) setUncontrolledSelected(key);
      onSelectionChange?.(key);
    },
    [isControlled, onSelectionChange],
  );

  const registerCellRef = useCallback((key: Key, node: HTMLDivElement | null) => {
    if (node) {
      cellRefs.current.set(key, node);
    } else {
      cellRefs.current.delete(key);
    }
  }, []);

  const focusNavAt = useCallback(
    (navIdx: number, colIdx: number) => {
      const targetRow = navRows[navIdx];
      if (!targetRow) return;
      updateFocusPos(navIdx, colIdx);

      let key: Key | null = null;
      if (targetRow.kind === "group") {
        key = targetRow.groupKey;
      } else if (targetRow.kind === "data") {
        const week = weeks[colIdx];
        if (!week) return;
        key = plannerCellKey(targetRow.row.id, week.id);
      } else if (targetRow.kind === "totals") {
        const week = weeks[colIdx];
        if (!week) return;
        key = totalNavKey(week.id);
      }

      if (key) {
        const node = cellRefs.current.get(key);
        if (node) {
          node.focus();
          node.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        }
      }
    },
    [navRows, weeks, updateFocusPos],
  );

  const openPopoverFor = useCallback(
    (navIdx: number, colIdx: number, key: Key) => {
      updateFocusPos(navIdx, colIdx);
      selectCell(key);
      activeTriggerRef.current = cellRefs.current.get(key) ?? null;
      setOpenCellKey((prev) => (prev === key ? null : key));
    },
    [selectCell, updateFocusPos],
  );

  const closePopoverAndReturnFocus = useCallback((returnKey: Key | null) => {
    setOpenCellKey(null);
    if (returnKey) {
      const node = cellRefs.current.get(returnKey);
      if (node) {
        queueMicrotask(() => node.focus());
      }
    }
  }, []);

  const handleGridClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const cellEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-planner-cell]",
      );
      if (!cellEl) return;
      const kind = cellEl.dataset.cellKind;
      const navIdx = Number(cellEl.dataset.navRow);
      const colIdx = Number(cellEl.dataset.navCol);
      const key = cellEl.dataset.cellKey;
      if (!Number.isInteger(navIdx) || !key) return;
      if (kind === "data" && Number.isInteger(colIdx)) {
        openPopoverFor(navIdx, colIdx, key);
      } else {
        updateFocusPos(navIdx, kind === "group" ? activeFocusRef.current.col : colIdx);
      }
    },
    [openPopoverFor, updateFocusPos],
  );

  const handleGridFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const cellEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-planner-cell]",
      );
      if (!cellEl) return;
      const kind = cellEl.dataset.cellKind;
      const navIdx = Number(cellEl.dataset.navRow);
      const colIdx = Number(cellEl.dataset.navCol);
      if (!Number.isInteger(navIdx)) return;
      if (kind === "group") {
        // Preserve column index when moving through a group header row.
        updateFocusPos(navIdx, activeFocusRef.current.col);
      } else if (Number.isInteger(colIdx)) {
        updateFocusPos(navIdx, colIdx);
      }
    },
    [updateFocusPos],
  );

  const handleGridKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.altKey) return;
      const cellEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-planner-cell]",
      );
      if (!cellEl) return;
      const kind = cellEl.dataset.cellKind;
      const navIdx = Number(cellEl.dataset.navRow);
      const colIdx = Number(cellEl.dataset.navCol);
      const key = cellEl.dataset.cellKey;
      if (!Number.isInteger(navIdx)) return;

      const lastRow = navRows.length - 1;
      const lastCol = weeks.length - 1;
      if (lastRow < 0 || lastCol < 0) return;

      const isGroup = kind === "group";
      const effectiveCol = isGroup ? activeFocusRef.current.col : colIdx;
      const rtl = isRtlElement(gridRef.current);

      switch (event.key) {
        case "ArrowRight": {
          event.preventDefault();
          if (isGroup) return;
          const delta = rtl ? -1 : 1;
          const nextCol = Math.max(0, Math.min(lastCol, colIdx + delta));
          focusNavAt(navIdx, nextCol);
          return;
        }
        case "ArrowLeft": {
          event.preventDefault();
          if (isGroup) return;
          const delta = rtl ? 1 : -1;
          const nextCol = Math.max(0, Math.min(lastCol, colIdx + delta));
          focusNavAt(navIdx, nextCol);
          return;
        }
        case "ArrowDown": {
          event.preventDefault();
          const nextRow = Math.min(lastRow, navIdx + 1);
          focusNavAt(nextRow, effectiveCol);
          return;
        }
        case "ArrowUp": {
          event.preventDefault();
          const nextRow = Math.max(0, navIdx - 1);
          focusNavAt(nextRow, effectiveCol);
          return;
        }
        case "Home": {
          event.preventDefault();
          if (event.ctrlKey || event.metaKey) {
            focusNavAt(0, 0);
          } else if (!isGroup) {
            focusNavAt(navIdx, 0);
          }
          return;
        }
        case "End": {
          event.preventDefault();
          if (event.ctrlKey || event.metaKey) {
            focusNavAt(lastRow, lastCol);
          } else if (!isGroup) {
            focusNavAt(navIdx, lastCol);
          }
          return;
        }
        case "PageDown": {
          event.preventDefault();
          if (isGroup) return;
          const nextCol = Math.min(lastCol, colIdx + weekPageStep);
          focusNavAt(navIdx, nextCol);
          return;
        }
        case "PageUp": {
          event.preventDefault();
          if (isGroup) return;
          const nextCol = Math.max(0, colIdx - weekPageStep);
          focusNavAt(navIdx, nextCol);
          return;
        }
        case "Enter":
        case " ": {
          if (kind === "data" && key) {
            event.preventDefault();
            openPopoverFor(navIdx, colIdx, key);
          }
          return;
        }
        case "Escape": {
          if (openCellKey !== null) {
            event.preventDefault();
            closePopoverAndReturnFocus(key ?? openCellKey);
          }
          return;
        }
        default:
          return;
      }
    },
    [
      navRows.length,
      weeks.length,
      focusNavAt,
      openPopoverFor,
      openCellKey,
      closePopoverAndReturnFocus,
    ],
  );

  // Resolve the currently open cell's context for the single shared Popover.
  const openCellContext = useMemo((): PlannerCellContext | null => {
    if (!openCellKey) return null;
    const pos = cellPositionByKey.get(openCellKey);
    if (!pos) return null;
    const item = flatRows[pos.dataIndex];
    const week = weeks[pos.colIdx];
    const entry = derivedGrid[pos.dataIndex]?.[pos.colIdx];
    if (!item || !week || !entry) return null;
    const cell = item.row.cells[week.id];
    return {
      cellKey: openCellKey,
      row: item.row,
      week,
      cell,
      committedPercent: entry.derived.committedPercent,
      tentativePercent: entry.derived.tentativePercent,
      capacityMinutes: entry.derived.capacityMinutes,
      band: entry.derived.band,
      close: () => closePopoverAndReturnFocus(openCellKey),
    };
  }, [
    openCellKey,
    cellPositionByKey,
    flatRows,
    weeks,
    derivedGrid,
    closePopoverAndReturnFocus,
  ]);

  // Compute weekly team totals when `showTotals` is enabled (DOM-007: Σ committed / Σ capacity).
  const weekTotals = useMemo(() => {
    if (!showTotals) return [];
    return weeks.map((week) => {
      let committed = 0;
      let capacity = 0;
      for (const { row } of flatRows) {
        if (row.kind === "unfilled") continue;
        const cell = row.cells[week.id];
        committed += toWholeMinutes(cell?.committedMinutes ?? 0);
        capacity += toWholeMinutes(cell?.capacityMinutes ?? week.capacityMinutes);
      }
      const derived = derivePlannerCell({
        committedMinutes: committed,
        tentativeMinutes: 0,
        capacityMinutes: capacity,
      });
      return {
        week,
        committed,
        capacity,
        percent: derived.committedPercent,
        band: derived.band,
      };
    });
  }, [showTotals, weeks, flatRows]);

  const skeletonRowIndices = useMemo(
    () => Array.from({ length: Math.max(1, loadingRowCount) }, (_, idx) => idx),
    [loadingRowCount],
  );

  const totalsNavEntry =
    showTotals && flatRows.length > 0 ? navRows[navRows.length - 1] : undefined;
  const totalsAriaRowIndex = totalRowCount;

  return (
    <div className="vps-planner">
      {showLegend ? (
        <div className="vps-planner__legend" role="group" aria-label={legendLabel}>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="low" aria-hidden="true" />
            <span>{copy.legendLow}</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="mid" aria-hidden="true" />
            <span>{copy.legendMid}</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="high" aria-hidden="true" />
            <span>{copy.legendHigh}</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="over" aria-hidden="true" />
            <span>{copy.legendOver}</span>
          </span>
          <span className="vps-planner__legend-item">
            <span
              className="vps-planner__swatch"
              data-tentative="true"
              aria-hidden="true"
            />
            <span>{copy.legendTentative}</span>
          </span>
          <span className="vps-planner__legend-item">
            <span
              className="vps-planner__swatch"
              data-acknowledged="true"
              aria-hidden="true"
            >
              <Icon icon={Check} size="sm" color="inherit" />
            </span>
            <span>{copy.legendAcknowledged}</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-closed="true" aria-hidden="true" />
            <span>{copy.legendClosed}</span>
          </span>
        </div>
      ) : null}

      {isPending ? (
        <>
          <Announcement text={loadingText(loadingLabel)} />
          <div
            className="vps-planner__scroll"
            role="grid"
            aria-label={ariaLabel}
            aria-busy="true"
            aria-colcount={totalColCount}
          >
            <div className="vps-planner__table">
              <div className="vps-planner__row vps-planner__row--header" role="row">
                <div
                  className="vps-planner__corner"
                  role="columnheader"
                  aria-colindex={firstColIndex}
                >
                  <span className="vps-planner__header-title">{nameColumnLabel}</span>
                </div>
                {weeks.map((week, idx) => {
                  const colIndex = idx + 2;
                  return (
                    <div
                      key={week.id}
                      className="vps-planner__week-header"
                      role="columnheader"
                      aria-colindex={colIndex}
                      data-closed={week.isClosed ? "true" : undefined}
                    >
                      <span className="vps-planner__week-label">{week.label}</span>
                      <span className="vps-planner__week-cap">
                        {week.isClosed
                          ? closedLabel
                          : formatPlannerHours(week.capacityMinutes)}
                      </span>
                    </div>
                  );
                })}
              </div>
              {skeletonRowIndices.map((idx) => (
                <div
                  key={idx}
                  className="vps-planner__row vps-planner__row--skeleton"
                  role="row"
                  aria-hidden="true"
                >
                  <div className="vps-planner__name-cell">
                    <span className="vps-planner__skeleton-avatar" />
                    <span className="vps-planner__skeleton-name" />
                  </div>
                  {weeks.map((week) => (
                    <div key={week.id} className="vps-planner__cell-slot">
                      <span className="vps-planner__skeleton-cell" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : flatRows.length === 0 ? (
        <div className="vps-planner__empty">
          {renderEmptyState ? (
            renderEmptyState()
          ) : (
            <EmptyState
              icon={Calendar}
              title={copy.emptyTitle}
              description={copy.emptyDescription}
            />
          )}
        </div>
      ) : (
        <div className="vps-planner__scroll">
          <div
            ref={gridRef}
            className="vps-planner__table"
            role="grid"
            aria-label={ariaLabel}
            aria-rowcount={totalRowCount}
            aria-colcount={totalColCount}
            onClick={handleGridClick}
            onFocus={handleGridFocus}
            onKeyDown={handleGridKeyDown}
          >
            {/* Sticky header row */}
            <div
              className="vps-planner__row vps-planner__row--header"
              role="row"
              aria-rowindex={headerRowIndex}
            >
              <div
                className="vps-planner__corner"
                role="columnheader"
                aria-colindex={firstColIndex}
              >
                <span className="vps-planner__header-title">{nameColumnLabel}</span>
              </div>
              {weeks.map((week, colIdx) => {
                const colIndex = colIdx + 2;
                const capText = week.isClosed
                  ? closedLabel
                  : formatPlannerHours(week.capacityMinutes);
                const headerAriaLabel = week.isClosed
                  ? `${week.label}, ${copy.closedWeekText}${week.rangeLabel ? `, ${week.rangeLabel}` : ""}`
                  : `${week.label}, ${copy.capacityLabel.toLowerCase()} ${capText}${week.rangeLabel ? `, ${week.rangeLabel}` : ""}`;
                return (
                  <div
                    key={week.id}
                    className="vps-planner__week-header"
                    role="columnheader"
                    aria-colindex={colIndex}
                    aria-label={headerAriaLabel}
                    data-closed={week.isClosed ? "true" : undefined}
                    title={week.note ?? week.rangeLabel}
                  >
                    <span className="vps-planner__week-label">
                      {week.label}
                      {week.isClosed ? (
                        <span
                          className="vps-planner__week-closed-icon"
                          aria-hidden="true"
                        >
                          <Icon icon={Ban} size="sm" color="inherit" />
                        </span>
                      ) : null}
                    </span>
                    <span className="vps-planner__week-cap">{capText}</span>
                  </div>
                );
              })}
            </div>

            {/* Sections (grouped or flat) */}
            {sections.map((section, sectionIdx) => (
              <div
                key={section.groupId ?? `section-${sectionIdx}`}
                className="vps-planner__section"
                role="rowgroup"
              >
                {section.groupLabel !== undefined &&
                section.groupId !== undefined &&
                section.groupNavIndex !== undefined
                  ? (() => {
                      const gKey = groupNavKey(section.groupId);
                      return (
                        <div
                          className="vps-planner__row vps-planner__row--group"
                          role="row"
                          aria-rowindex={section.groupAriaRowIndex}
                        >
                          <div
                            ref={(node) => registerCellRef(gKey, node)}
                            className="vps-planner__group-header"
                            role="rowheader"
                            aria-colindex={firstColIndex}
                            aria-colspan={totalColCount}
                            tabIndex={
                              clampedFocusRow === section.groupNavIndex
                                ? focusableInOrder
                                : focusableByScript
                            }
                            data-planner-cell=""
                            data-cell-kind="group"
                            data-cell-key={gKey}
                            data-nav-row={section.groupNavIndex}
                          >
                            <span className="vps-planner__group-header-sticky">
                              <span className="vps-planner__group-label">
                                {section.groupLabel}
                              </span>
                              <span className="vps-planner__group-count">
                                {section.rows.length}
                              </span>
                            </span>
                          </div>
                        </div>
                      );
                    })()
                  : null}

                {section.rows.map(({ row, dataIndex, navIndex, ariaRowIndex }) => {
                  const isUnfilled = row.kind === "unfilled";
                  const rowEntries = derivedGrid[dataIndex];
                  return (
                    <div
                      key={row.id}
                      className="vps-planner__row vps-planner__row--data"
                      role="row"
                      aria-rowindex={ariaRowIndex}
                      data-kind={row.kind ?? "person"}
                    >
                      <div
                        className="vps-planner__name-cell"
                        role="rowheader"
                        aria-colindex={firstColIndex}
                      >
                        {isUnfilled ? (
                          <span className="vps-planner__unfilled-icon" aria-hidden="true">
                            <Icon icon={UserPlus} size="sm" color="inherit" />
                          </span>
                        ) : (
                          <Avatar
                            name={row.name}
                            src={row.avatarSrc}
                            size="sm"
                            decorative
                          />
                        )}
                        <span className="vps-planner__name-text">
                          <span className="vps-planner__name" title={row.name}>
                            {row.name}
                          </span>
                          {row.subtitle ? (
                            <span className="vps-planner__subtitle" title={row.subtitle}>
                              {row.subtitle}
                            </span>
                          ) : null}
                        </span>
                      </div>

                      {weeks.map((week, colIdx) => {
                        const entry = rowEntries?.[colIdx];
                        if (!entry) return null;
                        return (
                          <PlannerGridCell
                            key={week.id}
                            cellKey={entry.key}
                            navRowIndex={navIndex}
                            colIdx={colIdx}
                            ariaColIndex={colIdx + 2}
                            derived={entry.derived}
                            accessibleLabel={entry.accessibleLabel}
                            isClosed={Boolean(week.isClosed)}
                            isFocused={
                              navIndex === clampedFocusRow && colIdx === clampedFocusCol
                            }
                            isSelected={currentSelectedKey === entry.key}
                            isOpen={openCellKey === entry.key}
                            onCellRef={registerCellRef}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Optional totals footer row */}
            {showTotals && flatRows.length > 0 && totalsNavEntry ? (
              <div
                className="vps-planner__row vps-planner__row--totals"
                role="row"
                aria-rowindex={totalsAriaRowIndex}
              >
                <div
                  className="vps-planner__name-cell vps-planner__name-cell--totals"
                  role="rowheader"
                  aria-colindex={firstColIndex}
                >
                  <span className="vps-planner__name">{totalsLabel}</span>
                </div>
                {weekTotals.map(({ week, committed, capacity, percent }, colIdx) => {
                  const colIndex = colIdx + 2;
                  const key = totalNavKey(week.id);
                  const isFocused =
                    totalsNavEntry.navIndex === clampedFocusRow &&
                    colIdx === clampedFocusCol;
                  return (
                    <div
                      key={week.id}
                      ref={(node) => registerCellRef(key, node)}
                      className="vps-planner__total-cell"
                      role="gridcell"
                      aria-colindex={colIndex}
                      aria-label={`${totalsLabel}, ${week.label}, ${percent}% of ${formatPlannerHours(capacity)} (${formatPlannerHours(committed)} ${copy.committedLabel.toLowerCase()})`}
                      tabIndex={isFocused ? focusableInOrder : focusableByScript}
                      data-planner-cell=""
                      data-cell-kind="total"
                      data-cell-key={key}
                      data-nav-row={totalsNavEntry.navIndex}
                      data-nav-col={colIdx}
                      data-closed={week.isClosed ? "true" : undefined}
                    >
                      {week.isClosed ? "—" : `${percent}%`}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Single shared non-modal detail popover anchored to the active cell (ADR-013, ENG-006 §14.3). */}
      {openCellContext ? (
        <AriaPopover
          triggerRef={activeTriggerRef}
          isOpen={openCellKey !== null}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) closePopoverAndReturnFocus(openCellContext.cellKey);
          }}
          isNonModal
          offset={popoverOffset}
          placement="bottom start"
          className="vps-popover vps-planner__popover"
        >
          <AriaDialog
            aria-label={`${openCellContext.row.name}, ${openCellContext.week.label} ${copy.detailsLabel}`}
            className="vps-popover__dialog vps-planner__popover-dialog"
          >
            {renderCellPopover ? (
              renderCellPopover(openCellContext)
            ) : (
              <DefaultCellPopover
                context={openCellContext}
                onAction={onAction}
                actionLabel={actionLabel}
                closeDetailsLabel={closeDetailsLabel}
                allocationsLabel={allocationsLabel}
                labels={copy}
              />
            )}
          </AriaDialog>
        </AriaPopover>
      ) : null}
    </div>
  );
}

function DefaultCellPopover({
  context,
  onAction,
  actionLabel,
  closeDetailsLabel,
  allocationsLabel,
  labels,
}: {
  context: PlannerCellContext;
  onAction?: (key: Key) => void;
  actionLabel: string;
  closeDetailsLabel: string;
  allocationsLabel: string;
  labels: PlannerGridLabels;
}) {
  const { cellKey, row, week, cell, capacityMinutes, close } = context;
  const derived = derivePlannerCell({
    committedMinutes: cell?.committedMinutes ?? 0,
    tentativeMinutes: cell?.tentativeMinutes ?? 0,
    capacityMinutes,
    isAcknowledged: cell?.isAcknowledged,
  });
  const isClosed = Boolean(week.isClosed);
  const status = resolvePopoverStatus({
    isClosed,
    band: derived.band,
    isAcknowledged: derived.isAcknowledged,
    tentativeMinutes: derived.tentativeMinutes,
    committedMinutes: derived.committedMinutes,
    labels,
  });

  return (
    <div className="vps-planner__popover-body">
      <div className="vps-planner__popover-header">
        <div className="vps-planner__popover-title-group">
          <div className="vps-planner__popover-title">{row.name}</div>
          <div className="vps-planner__popover-meta">
            {week.label}
            {week.rangeLabel ? ` · ${week.rangeLabel}` : ""} · {labels.capacityLabel}{" "}
            {formatPlannerHours(derived.capacityMinutes)}
          </div>
        </div>
        <IconButton
          icon={X}
          label={closeDetailsLabel}
          variant="ghost"
          size="sm"
          onPress={close}
        />
      </div>

      <div className="vps-planner__popover-summary">
        <StatusLabel tone={status.tone}>{status.label}</StatusLabel>
        <div className="vps-planner__popover-metrics">
          <span>
            {labels.committedLabel}:{" "}
            <strong>{formatPlannerHours(derived.committedMinutes)}</strong> (
            {derived.committedPercent}%)
          </span>
          {derived.tentativeMinutes > 0 ? (
            <span>
              {labels.tentativeLabel}:{" "}
              <strong>+{formatPlannerHours(derived.tentativeMinutes)}</strong> (+
              {derived.tentativePercent}%)
            </span>
          ) : null}
          {derived.excessMinutes > 0 ? (
            <span>
              {labels.overCapacityLabel}:{" "}
              <strong>+{formatPlannerHours(derived.excessMinutes)}</strong>
            </span>
          ) : null}
        </div>
      </div>

      {cell?.allocations && cell.allocations.length > 0 ? (
        <ul className="vps-planner__popover-list" aria-label={allocationsLabel}>
          {cell.allocations.map((alloc) => (
            <li key={alloc.id} className="vps-planner__popover-item">
              <span className="vps-planner__popover-project">
                {alloc.projectKey ? (
                  <LabelChip color={alloc.color}>{alloc.projectKey}</LabelChip>
                ) : null}
                <span>{alloc.project}</span>
              </span>
              <span className="vps-planner__popover-hours">
                {formatPlannerHours(alloc.minutes)}
                {alloc.isTentative ? ` ${labels.tentativeSuffix}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {cell?.note || week.note ? (
        <p className="vps-planner__popover-note">{cell?.note ?? week.note}</p>
      ) : null}

      {onAction && !isClosed ? (
        <div className="vps-planner__popover-actions">
          <Button
            variant="secondary"
            size="sm"
            onPress={() => {
              onAction(cellKey);
              close();
            }}
          >
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
