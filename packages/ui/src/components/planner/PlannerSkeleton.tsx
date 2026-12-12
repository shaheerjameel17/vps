// Skeleton loading state for PlannerGrid (ENG-006 §7, §19.4; PLT-111, A-35).
import { useMemo } from "react";
import { Announcement } from "../Announcement";
import { loadingText } from "../loadingText";
import { PlannerHeaderRow } from "./PlannerHeaderRow";
import type { PlannerGridLabels, PlannerWeek } from "./types";

export function PlannerSkeleton({
  ariaLabel,
  loadingLabel,
  loadingRowCount,
  totalColCount,
  weeks,
  nameColumnLabel,
  closedLabel,
  copy,
}: {
  ariaLabel: string;
  loadingLabel: string;
  loadingRowCount: number;
  totalColCount: number;
  weeks: readonly PlannerWeek[];
  nameColumnLabel: string;
  closedLabel: string;
  copy: PlannerGridLabels;
}) {
  const skeletonRowIndices = useMemo(
    () => Array.from({ length: Math.max(1, loadingRowCount) }, (_, idx) => idx),
    [loadingRowCount],
  );

  return (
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
          <PlannerHeaderRow
            weeks={weeks}
            nameColumnLabel={nameColumnLabel}
            closedLabel={closedLabel}
            copy={copy}
            isSkeleton
          />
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
  );
}
