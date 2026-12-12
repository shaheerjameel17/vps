// Sticky header row shared by loading skeleton and data grid (PLT-111, A-35).
import { Ban, Icon } from "../../icons";
import { formatPlannerHours } from "./plannerMath";
import {
  firstColIndex,
  headerRowIndex,
  type PlannerGridLabels,
  type PlannerWeek,
} from "./types";

export function PlannerHeaderRow({
  weeks,
  nameColumnLabel,
  closedLabel,
  copy,
  isSkeleton = false,
}: {
  weeks: readonly PlannerWeek[];
  nameColumnLabel: string;
  closedLabel: string;
  copy: PlannerGridLabels;
  isSkeleton?: boolean;
}) {
  return (
    <div
      className="vps-planner__row vps-planner__row--header"
      role="row"
      aria-rowindex={isSkeleton ? undefined : headerRowIndex}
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
        const headerAriaLabel = isSkeleton
          ? undefined
          : week.isClosed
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
            title={isSkeleton ? undefined : (week.note ?? week.rangeLabel)}
          >
            <span className="vps-planner__week-label">
              {week.label}
              {!isSkeleton && week.isClosed ? (
                <span className="vps-planner__week-closed-icon" aria-hidden="true">
                  <Icon icon={Ban} size="sm" color="inherit" />
                </span>
              ) : null}
            </span>
            <span className="vps-planner__week-cap">{capText}</span>
          </div>
        );
      })}
    </div>
  );
}
