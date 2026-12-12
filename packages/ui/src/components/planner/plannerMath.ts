// Pure math, key encoding and accessible-label helpers for PlannerGrid (PLT-95, PLT-111,
// A-17, A-18, A-35). `derivePlannerCell` is the single source of truth for cell math.
import type { Key } from "../../types";
import { formatDuration } from "../duration";
import type { StatusLabelTone } from "../StatusLabel";
import {
  defaultPlannerGridLabels,
  type DerivedPlannerCell,
  type PlannerGridLabels,
  type PlannerHeatBand,
} from "./types";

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

/** @internal Notifies the optional render-count test listener. */
export function notifyPlannerCellRender(cellKey: Key): void {
  cellRenderListener?.(cellKey);
}

export function toWholeMinutes(value: number): number {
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

export function groupNavKey(groupId: Key): Key {
  return `group:${encodeURIComponent(groupId)}`;
}

export function totalNavKey(weekId: Key): Key {
  return `total:${encodeURIComponent(weekId)}`;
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

export function resolvePopoverStatus(params: {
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

export function isRtlElement(element: HTMLElement | null): boolean {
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
