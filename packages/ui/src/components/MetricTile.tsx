// Metric tile (Linear ENG-006 §23.1; PRD-008 §2 principle 9; PLT-129): a label, one large
// number with a short unit, one quiet bar, and what the number is made of in a tooltip.
import { useId } from "react";
import { Button as AriaButton } from "react-aria-components";
import { Icon, Info } from "../icons";
import { ProgressBar } from "./ProgressBar";
import type { StatusLabelTone } from "./StatusLabel";
import { Tooltip, type TooltipRow } from "./Tooltip";

export interface MetricTileProgress {
  /** The share, in per cent. It may be more than 100. */
  value: number;
  tone?: StatusLabelTone;
  /** The share in words, for screen readers: "212 of 320 h". The per cent unless set. */
  valueLabel?: string;
}

export interface MetricTileDetail {
  /** One line: "212 h logged of 320 h planned". */
  label: string;
  /** The parts of the number. */
  rows?: readonly TooltipRow[];
}

export interface MetricTileProps {
  /** What the number is: "Hours used". */
  label: string;
  /** The number, formatted: "212". */
  value: string;
  /** A short unit after it: "h", "%". */
  unit?: string;
  /** A quiet bar under the number. */
  progress?: MetricTileProgress;
  /** What the number is made of. It opens when the pointer is on the tile, and on focus. */
  detail?: MetricTileDetail;
  /** The name of the button that holds the detail. "About" and the label unless set. */
  detailLabel?: string;
}

/** One number with its label, an optional quiet bar and an optional explanation in a tooltip. */
export function MetricTile({
  label,
  value,
  unit,
  progress,
  detail,
  detailLabel = `About ${label}`,
}: MetricTileProps) {
  const labelId = useId();
  return (
    <div className="vps-metric" role="group" aria-labelledby={labelId}>
      <span className="vps-metric__head">
        <span id={labelId} className="vps-metric__label">
          {label}
        </span>
        {detail ? (
          <Tooltip label={detail.label} rows={detail.rows}>
            <AriaButton className="vps-metric__detail" aria-label={detailLabel}>
              <Icon icon={Info} size="sm" color="inherit" />
            </AriaButton>
          </Tooltip>
        ) : null}
      </span>
      <span className="vps-metric__number">
        <span className="vps-metric__value">{value}</span>
        {unit ? (
          <>
            {" "}
            <span className="vps-metric__unit">{unit}</span>
          </>
        ) : null}
      </span>
      {progress ? (
        <span className="vps-metric__bar">
          <ProgressBar aria-label={label} isValueHidden {...progress} />
        </span>
      ) : null}
    </div>
  );
}
