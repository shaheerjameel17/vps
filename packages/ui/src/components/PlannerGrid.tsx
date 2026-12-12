// Planner grid pattern (Linear ENG-006 §3.3, §5, §6, §7, r12/r12a, §19.2, §19.5, §19.7;
// ADR-013; DOM-006, DOM-007; PLT-95, PLT-111, A-35). Shell composing the planner/ modules.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar } from "../icons";
import type { Key } from "../types";
import { EmptyState } from "./EmptyState";
import { useIsModalOpen } from "./modalLayer";
import { PlannerCellPopover } from "./planner/PlannerCellPopover";
import { PlannerHeaderRow } from "./planner/PlannerHeaderRow";
import { PlannerLegend } from "./planner/PlannerLegend";
import { usePlannerModel } from "./planner/plannerModel";
import { PlannerRows } from "./planner/PlannerRows";
import { PlannerSkeleton } from "./planner/PlannerSkeleton";
import {
  defaultPlannerGridLabels,
  defaultSkeletonRowCount,
  type PlannerCellContext,
  type PlannerGridProps,
} from "./planner/types";
import { usePlannerGridKeyboard } from "./planner/usePlannerGridKeyboard";

export {
  computePlannerPercent,
  derivePlannerCell,
  formatPlannerCellLabel,
  formatPlannerHours,
  getPlannerHeatBand,
  parsePlannerCellKey,
  plannerCellKey,
  setPlannerCellRenderListener,
} from "./planner/plannerMath";
export {
  defaultPlannerGridLabels,
  type DerivedPlannerCell,
  type PlannerAllocationDetail,
  type PlannerCell,
  type PlannerCellContext,
  type PlannerGridLabels,
  type PlannerGridProps,
  type PlannerHeatBand,
  type PlannerRow,
  type PlannerRowGroup,
  type PlannerWeek,
} from "./planner/types";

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
  const isControlled = selectedKey !== undefined;
  const [uncontrolledSelected, setUncontrolledSelected] = useState<Key | null>(
    defaultSelectedKey,
  );
  const currentSelectedKey = isControlled ? selectedKey : uncontrolledSelected;
  const [openCellKey, setOpenCellKey] = useState<Key | null>(null);

  const isModalOpen = useIsModalOpen();
  useEffect(() => {
    if (isModalOpen && openCellKey !== null) setOpenCellKey(null);
  }, [isModalOpen, openCellKey]);

  const selectCell = useCallback(
    (key: Key | null) => {
      if (!isControlled) setUncontrolledSelected(key);
      onSelectionChange?.(key);
    },
    [isControlled, onSelectionChange],
  );

  const model = usePlannerModel({ weeks, rows, groups, showTotals, copy });
  const keyboard = usePlannerGridKeyboard({
    gridRef,
    navRows: model.navRows,
    flatRows: model.flatRows,
    weeks,
    cellPositionByKey: model.cellPositionByKey,
    currentSelectedKey,
    openCellKey,
    setOpenCellKey,
    selectCell,
  });

  const openCellContext = useMemo((): PlannerCellContext | null => {
    if (!openCellKey) return null;
    const pos = model.cellPositionByKey.get(openCellKey);
    if (!pos) return null;
    const item = model.flatRows[pos.dataIndex];
    const week = weeks[pos.colIdx];
    const entry = model.derivedGrid[pos.dataIndex]?.[pos.colIdx];
    if (!item || !week || !entry) return null;
    return {
      cellKey: openCellKey,
      row: item.row,
      week,
      cell: item.row.cells[week.id],
      committedPercent: entry.derived.committedPercent,
      tentativePercent: entry.derived.tentativePercent,
      capacityMinutes: entry.derived.capacityMinutes,
      band: entry.derived.band,
      close: () => keyboard.closePopoverAndReturnFocus(openCellKey),
    };
  }, [openCellKey, model, weeks, keyboard.closePopoverAndReturnFocus]);

  return (
    <div className="vps-planner">
      {showLegend ? <PlannerLegend legendLabel={legendLabel} copy={copy} /> : null}

      {isPending ? (
        <PlannerSkeleton
          ariaLabel={ariaLabel}
          loadingLabel={loadingLabel}
          loadingRowCount={loadingRowCount}
          totalColCount={model.totalColCount}
          weeks={weeks}
          nameColumnLabel={nameColumnLabel}
          closedLabel={closedLabel}
          copy={copy}
        />
      ) : model.flatRows.length === 0 ? (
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
            aria-rowcount={model.totalRowCount}
            aria-colcount={model.totalColCount}
            onClick={keyboard.handleGridClick}
            onFocus={keyboard.handleGridFocus}
            onKeyDown={keyboard.handleGridKeyDown}
          >
            <PlannerHeaderRow
              weeks={weeks}
              nameColumnLabel={nameColumnLabel}
              closedLabel={closedLabel}
              copy={copy}
            />
            <PlannerRows
              sections={model.sections}
              weeks={weeks}
              derivedGrid={model.derivedGrid}
              totalColCount={model.totalColCount}
              clampedFocusRow={keyboard.clampedFocusRow}
              clampedFocusCol={keyboard.clampedFocusCol}
              currentSelectedKey={currentSelectedKey}
              openCellKey={openCellKey}
              registerCellRef={keyboard.registerCellRef}
              showTotals={showTotals}
              totalsNavEntry={model.totalsNavEntry}
              totalsAriaRowIndex={model.totalRowCount}
              totalsLabel={totalsLabel}
              weekTotals={model.weekTotals}
              copy={copy}
            />
          </div>
        </div>
      )}

      {openCellContext ? (
        <PlannerCellPopover
          context={openCellContext}
          triggerRef={keyboard.activeTriggerRef}
          isOpen={openCellKey !== null}
          onClose={keyboard.closePopoverAndReturnFocus}
          onAction={onAction}
          actionLabel={actionLabel}
          closeDetailsLabel={closeDetailsLabel}
          allocationsLabel={allocationsLabel}
          labels={copy}
          renderCellPopover={renderCellPopover}
        />
      ) : null}
    </div>
  );
}
