// Compact heat-map and state legend for PlannerGrid (ENG-006 §3.3, §5; PLT-111, A-35).
import { Check, Icon, TriangleAlert } from "../../icons";
import type { PlannerModel } from "./plannerModel";
import type { PlannerGridLabels } from "./types";

export function PlannerLegend({
  legendLabel,
  copy,
  has,
}: {
  legendLabel: string;
  copy: PlannerGridLabels;
  /** Which of the entries that not every planner needs to show. */
  has: PlannerModel["legend"];
}) {
  return (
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
        <span className="vps-planner__swatch" data-tentative="true" aria-hidden="true" />
        <span>{copy.legendTentative}</span>
      </span>
      <span className="vps-planner__legend-item">
        <span className="vps-planner__swatch" data-acknowledged="true" aria-hidden="true">
          <Icon icon={Check} size="sm" color="inherit" />
        </span>
        <span>{copy.legendAcknowledged}</span>
      </span>
      <span className="vps-planner__legend-item">
        <span className="vps-planner__swatch" data-closed="true" aria-hidden="true" />
        <span>{copy.legendClosed}</span>
      </span>
      {has.hasClosedDay ? (
        <span className="vps-planner__legend-item">
          <span className="vps-planner__swatch" data-mark="closed-day" aria-hidden="true">
            <span className="vps-planner__closed-day" />
          </span>
          <span>{copy.legendClosedDay}</span>
        </span>
      ) : null}
      {has.hasOverDay ? (
        <span className="vps-planner__legend-item">
          <span className="vps-planner__swatch" data-mark="over-day" aria-hidden="true">
            <Icon icon={TriangleAlert} size="sm" color="inherit" />
          </span>
          <span>{copy.legendOverDay}</span>
        </span>
      ) : null}
      {has.hasUnfilled ? (
        <span className="vps-planner__legend-item">
          <span className="vps-planner__swatch" data-mark="unfilled" aria-hidden="true" />
          <span>{copy.legendUnfilled}</span>
        </span>
      ) : null}
    </div>
  );
}
