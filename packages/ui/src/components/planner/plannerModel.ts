// Derived grid model for PlannerGrid (PLT-111, A-18, A-35): builds sections, flat rows,
// navigable row index, memoised cell math/labels, fast key lookup, and weekly totals.
import { useMemo } from "react";
import type { DayMark, Key } from "../../types";
import { readDay } from "../businessDate";
import { dayMarkText, weekdayOf } from "../dayMarks";
import {
  derivePlannerCell,
  formatNeededHours,
  formatPlannerCellLabel,
  formatPlannerHours,
  groupNavKey,
  plannerCellKey,
  toWholeMinutes,
} from "./plannerMath";
import {
  headerRowIndex,
  type DerivedCellEntry,
  type IndexedRow,
  type IndexedSection,
  type NavRow,
  type PlannerCell,
  type PlannerGridLabels,
  type PlannerRow,
  type PlannerRowGroup,
  type PlannerWeek,
  type PlannerWeekTotal,
} from "./types";

const workingDays = 5;

/** The closed days and days over capacity of a cell: their places, and what they say. */
function dayMarksOf(
  cell: PlannerCell | undefined,
  copy: PlannerGridLabels,
  locale: string,
): Pick<DerivedCellEntry, "description" | "closedWeekdays" | "hasOverDay"> {
  const closedDays = cell?.closedDays ?? [];
  const overDays = cell?.overDays ?? [];
  const list = (label: string, marks: readonly DayMark[]) =>
    marks.length > 0
      ? `${label}: ${marks.map((mark) => dayMarkText(mark, locale)).join("; ")}`
      : undefined;
  const weekdays = closedDays.map(({ date }) => {
    const day = readDay(date);
    return day === null ? workingDays : weekdayOf(day);
  });
  return {
    description:
      [list(copy.overDaysLabel, overDays), list(copy.closedDaysLabel, closedDays)]
        .filter(Boolean)
        .join(". ") || undefined,
    closedWeekdays: [...new Set(weekdays)].filter((weekday) => weekday < workingDays),
    hasOverDay: overDays.length > 0,
  };
}

/** What an unfilled row's cell says: the hours that are needed, and no load band. */
function unfilledCell(
  derived: DerivedCellEntry["derived"],
  names: string[],
  isClosed: boolean,
  copy: PlannerGridLabels,
): Pick<DerivedCellEntry, "derived" | "accessibleLabel"> {
  const minutes = derived.committedMinutes + derived.tentativeMinutes;
  const displayValue = formatNeededHours(minutes);
  // The name holds the text that is drawn: "16 h needed", "37:30 h needed", "0 m needed".
  const needed = displayValue.includes(":") ? `${displayValue} h` : displayValue;
  return {
    derived: {
      ...derived,
      band: "empty",
      isOver: false,
      excessMinutes: 0,
      isAcknowledged: false,
      hasTentative: false,
      isPureTentative: false,
      displayValue,
      tentativeDisplayValue: null,
    },
    accessibleLabel: [
      ...names,
      `${minutes > 0 ? needed : formatPlannerHours(0)} ${copy.neededText}`,
      ...(isClosed ? [copy.closedWeekText] : []),
    ].join(", "),
  };
}

export interface PlannerModel {
  /** What the grid holds that needs its own entry in the legend. */
  legend: { hasClosedDay: boolean; hasOverDay: boolean; hasUnfilled: boolean };
  sections: IndexedSection[];
  flatRows: IndexedRow[];
  navRows: NavRow[];
  totalRowCount: number;
  totalColCount: number;
  derivedGrid: DerivedCellEntry[][];
  cellPositionByKey: Map<Key, { navIndex: number; dataIndex: number; colIdx: number }>;
  weekTotals: PlannerWeekTotal[];
  totalsNavEntry: NavRow | undefined;
}

export function usePlannerModel(params: {
  weeks: readonly PlannerWeek[];
  rows?: readonly PlannerRow[];
  groups?: readonly PlannerRowGroup[];
  showTotals: boolean;
  copy: PlannerGridLabels;
  locale: string;
}): PlannerModel {
  const { weeks, rows, groups, showTotals, copy, locale } = params;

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

    return {
      sections: builtSections,
      flatRows: flat,
      navRows: nav,
      totalRowCount: ariaRow - 1,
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
        const isUnfilled = row.kind === "unfilled";
        rowEntries.push({
          key,
          isUnfilled,
          ...(isUnfilled
            ? unfilledCell(derived, [row.name, week.label], Boolean(week.isClosed), copy)
            : { derived, accessibleLabel }),
          ...dayMarksOf(cell, copy, locale),
        });
      }
      byDataIndex.push(rowEntries);
    }
    return byDataIndex;
  }, [flatRows, weeks, copy, locale]);

  const legend = useMemo(() => {
    const entries = derivedGrid.flat();
    return {
      hasClosedDay: entries.some((entry) => entry.closedWeekdays.length > 0),
      hasOverDay: entries.some((entry) => entry.hasOverDay),
      hasUnfilled: entries.some((entry) => entry.isUnfilled),
    };
  }, [derivedGrid]);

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

  // Compute weekly team totals when `showTotals` is enabled (DOM-007: Σ committed / Σ capacity).
  const weekTotals = useMemo((): PlannerWeekTotal[] => {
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

  const totalsNavEntry =
    showTotals && flatRows.length > 0 ? navRows[navRows.length - 1] : undefined;

  return {
    legend,
    sections,
    flatRows,
    navRows,
    totalRowCount,
    totalColCount,
    derivedGrid,
    cellPositionByKey,
    weekTotals,
    totalsNavEntry,
  };
}
