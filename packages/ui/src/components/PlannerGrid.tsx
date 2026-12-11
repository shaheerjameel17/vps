// Planner grid pattern (Linear ENG-006 §3.3, §5, §6, §7, r12/r12a, §19.2, §19.5, §19.7;
// ADR-013; DOM-006, DOM-007; PLT-95). A real ARIA grid (role="grid") of people or projects
// across weekly columns using `size/cell/week`, with a sticky name column, sticky week
// capacity headers, heat-map cells showing % of capacity, non-colour cues for tentative,
// over-capacity, acknowledged and closed weeks, roving keyboard focus, and a non-modal
// detail popover per cell.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Dialog as AriaDialog, Popover as AriaPopover } from "react-aria-components";
import { Ban, Calendar, Check, Icon, TriangleAlert, UserPlus, X } from "../icons";
import type { BusinessDate, Key } from "../types";
import { Announcement } from "./Announcement";
import { Avatar } from "./Avatar";
import { Button, IconButton } from "./Button";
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
const minutesPerHour = 60;
const lowBandThreshold = 50;
const highBandThreshold = 90;
const overBandThreshold = 100;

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
 * Formats integer minutes as prose duration per ENG-006 §9 & §19.6:
 * whole hours as `"32 h"`, mixed as `"2 h 30 m"`, sub-hour as `"45 m"`, zero as `"0 h"`.
 */
export function formatPlannerHours(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / minutesPerHour);
  const mins = safe % minutesPerHour;
  if (hours === 0 && mins === 0) return "0 h";
  if (mins === 0) return `${hours} h`;
  if (hours === 0) return `${mins} m`;
  return `${hours} h ${mins} m`;
}

/** Computes the integer percentage of capacity (`0` when capacity is 0). */
export function computePlannerPercent(minutes: number, capacityMinutes: number): number {
  if (capacityMinutes <= 0 || minutes <= 0) return 0;
  return Math.round((minutes / capacityMinutes) * overBandThreshold);
}

/** Maps a committed utilization percentage to its ENG-006 §3.3 heat band. */
export function getPlannerHeatBand(committedPercent: number): PlannerHeatBand {
  if (committedPercent <= 0) return "empty";
  if (committedPercent < lowBandThreshold) return "low";
  if (committedPercent < highBandThreshold) return "mid";
  if (committedPercent <= overBandThreshold) return "high";
  return "over";
}

/**
 * Builds the complete accessible text for a Planner heat-map cell so colour is never the
 * only signal (ENG-006 §8, PLT-95).
 */
export function formatPlannerCellLabel(params: {
  rowName: string;
  weekLabel: string;
  committedMinutes: number;
  tentativeMinutes: number;
  capacityMinutes: number;
  isClosed: boolean;
  isAcknowledged: boolean;
}): string {
  const {
    rowName,
    weekLabel,
    committedMinutes,
    tentativeMinutes,
    capacityMinutes,
    isClosed,
    isAcknowledged,
  } = params;
  const committedPct = computePlannerPercent(committedMinutes, capacityMinutes);
  const tentativePct = computePlannerPercent(tentativeMinutes, capacityMinutes);
  const capText = formatPlannerHours(capacityMinutes);
  const parts: string[] = [rowName, weekLabel];

  if (committedPct === 0 && tentativePct === 0) {
    parts.push(`0% of ${capText}`);
    if (!isClosed) parts.push("empty");
  } else if (committedPct === 0 && tentativePct > 0) {
    parts.push(`+${tentativePct}% of ${capText}`);
    parts.push("tentative");
  } else if (tentativePct > 0) {
    parts.push(`${committedPct}% +${tentativePct}% of ${capText}`);
    parts.push("tentative");
  } else {
    parts.push(`${committedPct}% of ${capText}`);
  }

  if (committedPct > overBandThreshold && capacityMinutes > 0) {
    const excess = committedMinutes - capacityMinutes;
    parts.push(`overallocated by ${formatPlannerHours(excess)}`);
    if (isAcknowledged) parts.push("acknowledged");
  }

  if (isClosed) {
    parts.push("closed week");
  }

  return parts.join(", ");
}

function resolvePopoverStatus(params: {
  isClosed: boolean;
  band: PlannerHeatBand;
  isAcknowledged: boolean;
  tentativeMinutes: number;
  committedMinutes: number;
}): { tone: StatusLabelTone; label: string } {
  const { isClosed, band, isAcknowledged, tentativeMinutes, committedMinutes } = params;
  if (isClosed) return { tone: "neutral", label: "Closed week" };
  if (band === "over" && isAcknowledged)
    return { tone: "warning", label: "Overallocated (acknowledged)" };
  if (band === "over") return { tone: "danger", label: "Overallocated" };
  if (committedMinutes === 0 && tentativeMinutes > 0)
    return { tone: "info", label: "Tentative" };
  if (tentativeMinutes > 0) return { tone: "info", label: "Committed + tentative" };
  if (committedMinutes > 0) return { tone: "success", label: "Committed" };
  return { tone: "neutral", label: "Available" };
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
  ariaRowIndex: number;
}

interface IndexedSection {
  groupId?: Key;
  groupLabel?: string;
  groupAriaRowIndex?: number;
  rows: IndexedRow[];
}

export function PlannerGrid({
  "aria-label": ariaLabel,
  weeks,
  rows,
  groups,
  nameColumnLabel = "Person",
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
  const gridRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<Key, HTMLDivElement>>(new Map());
  const activeTriggerRef = useRef<HTMLDivElement | null>(null);

  const isControlled = selectedKey !== undefined;
  const [uncontrolledSelected, setUncontrolledSelected] = useState<Key | null>(
    defaultSelectedKey,
  );
  const currentSelectedKey = isControlled ? selectedKey : uncontrolledSelected;

  const [openCellKey, setOpenCellKey] = useState<Key | null>(null);
  const [focusPos, setFocusPos] = useState<{ row: number; col: number }>({
    row: 0,
    col: 0,
  });

  // ENG-006 §19.4 overlay rule: opening a modal closes non-modal overlays behind it.
  const isModalOpen = useIsModalOpen();
  useEffect(() => {
    if (isModalOpen && openCellKey !== null) {
      setOpenCellKey(null);
    }
  }, [isModalOpen, openCellKey]);

  const { sections, flatRows, totalRowCount } = useMemo(() => {
    const builtSections: IndexedSection[] = [];
    const flat: IndexedRow[] = [];
    let ariaRow = headerRowIndex + 1;

    if (groups && groups.length > 0) {
      for (const group of groups) {
        const groupAriaRowIndex = ariaRow;
        ariaRow += 1;
        const indexedRows: IndexedRow[] = [];
        for (const row of group.rows) {
          const item: IndexedRow = { row, dataIndex: flat.length, ariaRowIndex: ariaRow };
          flat.push(item);
          indexedRows.push(item);
          ariaRow += 1;
        }
        builtSections.push({
          groupId: group.id,
          groupLabel: group.label,
          groupAriaRowIndex,
          rows: indexedRows,
        });
      }
    } else if (rows && rows.length > 0) {
      const indexedRows: IndexedRow[] = [];
      for (const row of rows) {
        const item: IndexedRow = { row, dataIndex: flat.length, ariaRowIndex: ariaRow };
        flat.push(item);
        indexedRows.push(item);
        ariaRow += 1;
      }
      builtSections.push({ rows: indexedRows });
    }

    const total = ariaRow - 1 + (showTotals && flat.length > 0 ? 1 : 0);
    return { sections: builtSections, flatRows: flat, totalRowCount: total };
  }, [groups, rows, showTotals]);

  const totalColCount = weeks.length + 1;

  // Clamp roving focus position if rows or weeks shrink.
  const clampedFocusRow =
    flatRows.length > 0 ? Math.min(focusPos.row, flatRows.length - 1) : 0;
  const clampedFocusCol = weeks.length > 0 ? Math.min(focusPos.col, weeks.length - 1) : 0;

  const selectCell = useCallback(
    (key: Key | null) => {
      if (!isControlled) setUncontrolledSelected(key);
      onSelectionChange?.(key);
    },
    [isControlled, onSelectionChange],
  );

  const focusCellAt = useCallback(
    (rowIdx: number, colIdx: number) => {
      const targetRow = flatRows[rowIdx];
      const targetWeek = weeks[colIdx];
      if (!targetRow || !targetWeek) return;
      setFocusPos({ row: rowIdx, col: colIdx });
      const key = plannerCellKey(targetRow.row.id, targetWeek.id);
      const node = cellRefs.current.get(key);
      if (node) {
        node.focus();
        node.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      }
    },
    [flatRows, weeks],
  );

  const openPopoverFor = useCallback(
    (rowIdx: number, colIdx: number, key: Key) => {
      setFocusPos({ row: rowIdx, col: colIdx });
      selectCell(key);
      activeTriggerRef.current = cellRefs.current.get(key) ?? null;
      setOpenCellKey((prev) => (prev === key ? null : key));
    },
    [selectCell],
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

  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    rowIdx: number,
    colIdx: number,
    key: Key,
  ) => {
    if (event.altKey) return;
    const lastRow = flatRows.length - 1;
    const lastCol = weeks.length - 1;
    if (lastRow < 0 || lastCol < 0) return;

    const rtl = isRtlElement(gridRef.current);

    switch (event.key) {
      case "ArrowRight": {
        event.preventDefault();
        const delta = rtl ? -1 : 1;
        const nextCol = Math.max(0, Math.min(lastCol, colIdx + delta));
        focusCellAt(rowIdx, nextCol);
        return;
      }
      case "ArrowLeft": {
        event.preventDefault();
        const delta = rtl ? 1 : -1;
        const nextCol = Math.max(0, Math.min(lastCol, colIdx + delta));
        focusCellAt(rowIdx, nextCol);
        return;
      }
      case "ArrowDown": {
        event.preventDefault();
        const nextRow = Math.min(lastRow, rowIdx + 1);
        focusCellAt(nextRow, colIdx);
        return;
      }
      case "ArrowUp": {
        event.preventDefault();
        const nextRow = Math.max(0, rowIdx - 1);
        focusCellAt(nextRow, colIdx);
        return;
      }
      case "Home": {
        event.preventDefault();
        if (event.ctrlKey || event.metaKey) {
          focusCellAt(0, 0);
        } else {
          focusCellAt(rowIdx, 0);
        }
        return;
      }
      case "End": {
        event.preventDefault();
        if (event.ctrlKey || event.metaKey) {
          focusCellAt(lastRow, lastCol);
        } else {
          focusCellAt(rowIdx, lastCol);
        }
        return;
      }
      case "PageDown": {
        event.preventDefault();
        const nextCol = Math.min(lastCol, colIdx + weekPageStep);
        focusCellAt(rowIdx, nextCol);
        return;
      }
      case "PageUp": {
        event.preventDefault();
        const nextCol = Math.max(0, colIdx - weekPageStep);
        focusCellAt(rowIdx, nextCol);
        return;
      }
      case "Enter":
      case " ": {
        event.preventDefault();
        openPopoverFor(rowIdx, colIdx, key);
        return;
      }
      case "Escape": {
        if (openCellKey !== null) {
          event.preventDefault();
          closePopoverAndReturnFocus(key);
        }
        return;
      }
      default:
        return;
    }
  };

  // Resolve the currently open cell's context for the single shared Popover.
  const openCellContext = useMemo((): PlannerCellContext | null => {
    if (!openCellKey) return null;
    for (const item of flatRows) {
      for (const week of weeks) {
        const key = plannerCellKey(item.row.id, week.id);
        if (key === openCellKey) {
          const cell = item.row.cells[week.id];
          const capacityMinutes = cell?.capacityMinutes ?? week.capacityMinutes;
          const committedMinutes = cell?.committedMinutes ?? 0;
          const tentativeMinutes = cell?.tentativeMinutes ?? 0;
          const committedPercent = computePlannerPercent(
            committedMinutes,
            capacityMinutes,
          );
          const tentativePercent = computePlannerPercent(
            tentativeMinutes,
            capacityMinutes,
          );
          const band = getPlannerHeatBand(committedPercent);
          return {
            cellKey: key,
            row: item.row,
            week,
            cell,
            committedPercent,
            tentativePercent,
            capacityMinutes,
            band,
            close: () => closePopoverAndReturnFocus(key),
          };
        }
      }
    }
    return null;
  }, [openCellKey, flatRows, weeks, closePopoverAndReturnFocus]);

  // Compute weekly team totals when `showTotals` is enabled (DOM-007: Σ committed / Σ capacity).
  const weekTotals = useMemo(() => {
    if (!showTotals) return [];
    return weeks.map((week) => {
      let committed = 0;
      let capacity = 0;
      for (const { row } of flatRows) {
        if (row.kind === "unfilled") continue;
        const cell = row.cells[week.id];
        committed += cell?.committedMinutes ?? 0;
        capacity += cell?.capacityMinutes ?? week.capacityMinutes;
      }
      const percent = computePlannerPercent(committed, capacity);
      return { week, committed, capacity, percent, band: getPlannerHeatBand(percent) };
    });
  }, [showTotals, weeks, flatRows]);

  const skeletonRowIndices = useMemo(
    () => Array.from({ length: Math.max(1, loadingRowCount) }, (_, idx) => idx),
    [loadingRowCount],
  );

  const registerCellRef = (key: Key) => (node: HTMLDivElement | null) => {
    if (node) {
      cellRefs.current.set(key, node);
    } else {
      cellRefs.current.delete(key);
    }
  };

  const totalsAriaRowIndex = totalRowCount;

  return (
    <div className="vps-planner">
      {showLegend ? (
        <div className="vps-planner__legend" role="group" aria-label="Capacity legend">
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="low" aria-hidden="true" />
            <span>&lt;50%</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="mid" aria-hidden="true" />
            <span>50–89%</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="high" aria-hidden="true" />
            <span>90–100%</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-band="over" aria-hidden="true" />
            <span>&gt;100% over</span>
          </span>
          <span className="vps-planner__legend-item">
            <span
              className="vps-planner__swatch"
              data-tentative="true"
              aria-hidden="true"
            />
            <span>Tentative (+%)</span>
          </span>
          <span className="vps-planner__legend-item">
            <span
              className="vps-planner__swatch"
              data-acknowledged="true"
              aria-hidden="true"
            >
              <Icon icon={Check} size="sm" color="inherit" />
            </span>
            <span>Acknowledged</span>
          </span>
          <span className="vps-planner__legend-item">
            <span className="vps-planner__swatch" data-closed="true" aria-hidden="true" />
            <span>Closed week</span>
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
                          ? "Closed"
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
              title="No planner rows"
              description="Add people or projects to see weekly capacity and allocations."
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
                  ? "Closed"
                  : formatPlannerHours(week.capacityMinutes);
                const headerAriaLabel = week.isClosed
                  ? `${week.label}, closed week${week.rangeLabel ? `, ${week.rangeLabel}` : ""}`
                  : `${week.label}, capacity ${capText}${week.rangeLabel ? `, ${week.rangeLabel}` : ""}`;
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
                {section.groupLabel !== undefined ? (
                  <div
                    className="vps-planner__row vps-planner__row--group"
                    role="row"
                    aria-rowindex={section.groupAriaRowIndex}
                  >
                    <div
                      className="vps-planner__group-header"
                      role="rowheader"
                      aria-colindex={firstColIndex}
                    >
                      <span className="vps-planner__group-label">
                        {section.groupLabel}
                      </span>
                      <span className="vps-planner__group-count">
                        {section.rows.length}
                      </span>
                    </div>
                    {weeks.map((week, colIdx) => {
                      const colIndex = colIdx + 2;
                      return (
                        <div
                          key={week.id}
                          className="vps-planner__group-filler"
                          role="gridcell"
                          aria-colindex={colIndex}
                          data-closed={week.isClosed ? "true" : undefined}
                        />
                      );
                    })}
                  </div>
                ) : null}

                {section.rows.map(({ row, dataIndex, ariaRowIndex }) => {
                  const isUnfilled = row.kind === "unfilled";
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
                        const colIndex = colIdx + 2;
                        const key = plannerCellKey(row.id, week.id);
                        const cell = row.cells[week.id];
                        const capacityMinutes =
                          cell?.capacityMinutes ?? week.capacityMinutes;
                        const committedMinutes = cell?.committedMinutes ?? 0;
                        const tentativeMinutes = cell?.tentativeMinutes ?? 0;
                        const committedPct = computePlannerPercent(
                          committedMinutes,
                          capacityMinutes,
                        );
                        const tentativePct = computePlannerPercent(
                          tentativeMinutes,
                          capacityMinutes,
                        );
                        const band = getPlannerHeatBand(committedPct);
                        const isClosed = Boolean(week.isClosed);
                        const isAcknowledged = Boolean(
                          band === "over" && cell?.isAcknowledged,
                        );
                        const hasTentative = tentativePct > 0;
                        const isPureTentative = committedPct === 0 && hasTentative;
                        const isFocused =
                          dataIndex === clampedFocusRow && colIdx === clampedFocusCol;
                        const isSelected = currentSelectedKey === key;
                        const isOpen = openCellKey === key;

                        const accessibleLabel = formatPlannerCellLabel({
                          rowName: row.name,
                          weekLabel: week.label,
                          committedMinutes,
                          tentativeMinutes,
                          capacityMinutes,
                          isClosed,
                          isAcknowledged,
                        });

                        return (
                          <div
                            key={week.id}
                            className="vps-planner__cell-slot"
                            role="none"
                          >
                            <div
                              ref={registerCellRef(key)}
                              role="gridcell"
                              aria-colindex={colIndex}
                              aria-label={accessibleLabel}
                              aria-selected={isSelected ? "true" : undefined}
                              aria-haspopup="dialog"
                              aria-expanded={isOpen ? "true" : "false"}
                              tabIndex={isFocused ? focusableInOrder : focusableByScript}
                              className="vps-planner__cell"
                              data-band={isPureTentative ? "tentative-only" : band}
                              data-tentative={hasTentative ? "true" : undefined}
                              data-acknowledged={isAcknowledged ? "true" : undefined}
                              data-closed={isClosed ? "true" : undefined}
                              data-selected={isSelected ? "true" : undefined}
                              onClick={() => openPopoverFor(dataIndex, colIdx, key)}
                              onFocus={() => setFocusPos({ row: dataIndex, col: colIdx })}
                              onKeyDown={(e) =>
                                handleCellKeyDown(e, dataIndex, colIdx, key)
                              }
                            >
                              <span
                                className="vps-planner__cell-value"
                                aria-hidden="true"
                              >
                                {band === "over" ? (
                                  <span className="vps-planner__cell-icon">
                                    <Icon
                                      icon={isAcknowledged ? Check : TriangleAlert}
                                      size="sm"
                                      color="inherit"
                                    />
                                  </span>
                                ) : null}
                                <span className="vps-planner__cell-pct">
                                  {committedPct > 0
                                    ? `${committedPct}%`
                                    : isPureTentative
                                      ? `+${tentativePct}%`
                                      : "—"}
                                </span>
                              </span>
                              {committedPct > 0 && hasTentative ? (
                                <span
                                  className="vps-planner__cell-tentative"
                                  aria-hidden="true"
                                >
                                  +{tentativePct}%
                                </span>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Optional totals footer row */}
            {showTotals && flatRows.length > 0 ? (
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
                  return (
                    <div
                      key={week.id}
                      className="vps-planner__total-cell"
                      role="gridcell"
                      aria-colindex={colIndex}
                      aria-label={`${totalsLabel}, ${week.label}, ${percent}% of ${formatPlannerHours(capacity)} (${formatPlannerHours(committed)} committed)`}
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
            aria-label={`${openCellContext.row.name}, ${openCellContext.week.label} details`}
            className="vps-popover__dialog vps-planner__popover-dialog"
          >
            {renderCellPopover ? (
              renderCellPopover(openCellContext)
            ) : (
              <DefaultCellPopover
                context={openCellContext}
                onAction={onAction}
                actionLabel={actionLabel}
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
}: {
  context: PlannerCellContext;
  onAction?: (key: Key) => void;
  actionLabel: string;
}) {
  const {
    cellKey,
    row,
    week,
    cell,
    committedPercent,
    tentativePercent,
    capacityMinutes,
    band,
    close,
  } = context;
  const committedMinutes = cell?.committedMinutes ?? 0;
  const tentativeMinutes = cell?.tentativeMinutes ?? 0;
  const isClosed = Boolean(week.isClosed);
  const isAcknowledged = Boolean(band === "over" && cell?.isAcknowledged);
  const status = resolvePopoverStatus({
    isClosed,
    band,
    isAcknowledged,
    tentativeMinutes,
    committedMinutes,
  });
  const excessMinutes = Math.max(0, committedMinutes - capacityMinutes);

  return (
    <div className="vps-planner__popover-body">
      <div className="vps-planner__popover-header">
        <div className="vps-planner__popover-title-group">
          <div className="vps-planner__popover-title">{row.name}</div>
          <div className="vps-planner__popover-meta">
            {week.label}
            {week.rangeLabel ? ` · ${week.rangeLabel}` : ""} · Capacity{" "}
            {formatPlannerHours(capacityMinutes)}
          </div>
        </div>
        <IconButton
          icon={X}
          label="Close details"
          variant="ghost"
          size="sm"
          onPress={close}
        />
      </div>

      <div className="vps-planner__popover-summary">
        <StatusLabel tone={status.tone}>{status.label}</StatusLabel>
        <div className="vps-planner__popover-metrics">
          <span>
            Committed: <strong>{formatPlannerHours(committedMinutes)}</strong> (
            {committedPercent}%)
          </span>
          {tentativeMinutes > 0 ? (
            <span>
              Tentative: <strong>+{formatPlannerHours(tentativeMinutes)}</strong> (+
              {tentativePercent}%)
            </span>
          ) : null}
          {excessMinutes > 0 ? (
            <span>
              Over capacity: <strong>+{formatPlannerHours(excessMinutes)}</strong>
            </span>
          ) : null}
        </div>
      </div>

      {cell?.allocations && cell.allocations.length > 0 ? (
        <ul className="vps-planner__popover-list" aria-label="Allocations">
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
                {alloc.isTentative ? " (tentative)" : ""}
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
