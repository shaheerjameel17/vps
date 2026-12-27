// Memoised Planner grid cell, sections (group headers + data rows) and totals footer row
// (PLT-95, PLT-111, A-18, A-34, A-35).
import { memo, useCallback, useId, type CSSProperties } from "react";
import { Check, Icon, TriangleAlert, UserPlus } from "../../icons";
import type { Key } from "../../types";
import { Avatar } from "../Avatar";
import {
  formatPlannerHours,
  groupNavKey,
  notifyPlannerCellRender,
  totalNavKey,
} from "./plannerMath";
import {
  firstColIndex,
  focusableByScript,
  focusableInOrder,
  type DerivedCellEntry,
  type IndexedSection,
  type NavRow,
  type PlannerGridLabels,
  type PlannerWeek,
  type PlannerWeekTotal,
} from "./types";

interface PlannerGridCellProps {
  cellKey: Key;
  navRowIndex: number;
  colIdx: number;
  ariaColIndex: number;
  entry: DerivedCellEntry;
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
  entry,
  isClosed,
  isFocused,
  isSelected,
  isOpen,
  onCellRef,
}: PlannerGridCellProps) {
  notifyPlannerCellRender(cellKey);
  const handleRef = useCallback(
    (node: HTMLDivElement | null) => onCellRef(cellKey, node),
    [cellKey, onCellRef],
  );
  const descriptionId = useId();
  const {
    derived,
    accessibleLabel,
    description,
    isUnfilled,
    closedWeekdays,
    hasOverDay,
  } = entry;
  const isNeeded = isUnfilled && derived.displayValue !== "—";
  const { band, isAcknowledged, hasTentative, isPureTentative } = derived;

  return (
    <div className="vps-planner__cell-slot" role="none">
      <div
        ref={handleRef}
        role="gridcell"
        aria-colindex={ariaColIndex}
        aria-label={accessibleLabel}
        aria-describedby={description ? descriptionId : undefined}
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
        data-band={isNeeded ? "unfilled" : isPureTentative ? "tentative-only" : band}
        data-tentative={hasTentative ? "true" : undefined}
        data-acknowledged={isAcknowledged ? "true" : undefined}
        data-closed={isClosed ? "true" : undefined}
        data-selected={isSelected ? "true" : undefined}
      >
        <span className="vps-planner__cell-value" aria-hidden="true">
          {band === "over" || hasOverDay ? (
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
        {closedWeekdays.map((weekday) => (
          <span
            key={weekday}
            className="vps-planner__closed-day"
            style={{ "--weekday": weekday } as CSSProperties}
            aria-hidden="true"
          />
        ))}
        {description ? (
          <span id={descriptionId} hidden>
            {description}
          </span>
        ) : null}
      </div>
    </div>
  );
});

export function PlannerRows({
  sections,
  weeks,
  derivedGrid,
  totalColCount,
  clampedFocusRow,
  clampedFocusCol,
  currentSelectedKey,
  openCellKey,
  registerCellRef,
  showTotals,
  totalsNavEntry,
  totalsAriaRowIndex,
  totalsLabel,
  weekTotals,
  copy,
}: {
  sections: readonly IndexedSection[];
  weeks: readonly PlannerWeek[];
  derivedGrid: readonly (readonly DerivedCellEntry[])[];
  totalColCount: number;
  clampedFocusRow: number;
  clampedFocusCol: number;
  currentSelectedKey: Key | null;
  openCellKey: Key | null;
  registerCellRef: (key: Key, node: HTMLDivElement | null) => void;
  showTotals: boolean;
  totalsNavEntry: NavRow | undefined;
  totalsAriaRowIndex: number;
  totalsLabel: string;
  weekTotals: readonly PlannerWeekTotal[];
  copy: PlannerGridLabels;
}) {
  return (
    <>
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
                    <Avatar name={row.name} src={row.avatarSrc} size="sm" decorative />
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
                      entry={entry}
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

      {showTotals && totalsNavEntry ? (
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
              totalsNavEntry.navIndex === clampedFocusRow && colIdx === clampedFocusCol;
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
    </>
  );
}
