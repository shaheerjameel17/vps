// Compact heat-map and state legend for PlannerGrid (ENG-006 §3.3, §5; PLT-111, A-35).
import { Check, Icon } from "../../icons";
import type { PlannerGridLabels } from "./types";

export function PlannerLegend({
  legendLabel,
  copy,
}: {
  legendLabel: string;
  copy: PlannerGridLabels;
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
    </div>
  );
}
