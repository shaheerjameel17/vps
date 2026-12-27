// Progress bar (Linear ENG-006 §8, §23.1; PLT-138): how much of an amount is used, as a bar and
// a text. It is a meter, not the progress of a task. Past 100% the whole bar is the value, and
// the part over the limit is marked. It is the only bar: the metric tile uses it (PLT-129).
import type { CSSProperties } from "react";
import type { StatusLabelTone } from "./StatusLabel";
import { useVultoLocale } from "./VultoProvider";

export interface ProgressBarProps {
  /** Names what is measured: "Hours budget". Required. */
  "aria-label": string;
  /** The share that is used, in per cent. It may be more than 100. */
  value: number;
  /** The value in words: "212 of 320 h". The per cent unless set. */
  valueLabel?: string;
  /** One of the statuses. `neutral` unless set. The part over 100 is always danger. */
  tone?: StatusLabelTone;
  /** Shows the bar alone, where the same text is next to it. It is still read. */
  isValueHidden?: boolean;
  /** Said after the value when it is over 100, with the per cent over: "25% over". */
  formatOver?: (percent: string) => string;
}

const defaultFormatOver = (percent: string) => `${percent} over`;
const start = 0;
const limit = 100;

/** Bar for a used share, such as a budget, with a text value and a mark for what is over 100%. */
export function ProgressBar({
  "aria-label": ariaLabel,
  value,
  valueLabel,
  tone = "neutral",
  isValueHidden = false,
  formatOver = defaultFormatOver,
}: ProgressBarProps) {
  const locale = useVultoLocale();
  const amount = Number.isFinite(value) ? Math.max(start, value) : start;
  const isOver = amount > limit;
  const percent = (share: number) =>
    new Intl.NumberFormat(locale, { style: "percent" }).format(share / limit);
  const text = valueLabel ?? percent(amount);
  // Over the limit, the track is the value and the limit is a mark on it.
  const scale = Math.max(amount, limit);
  return (
    <span
      className="vps-progress"
      role="meter"
      aria-label={ariaLabel}
      aria-valuemin={start}
      aria-valuemax={scale}
      aria-valuenow={amount}
      aria-valuetext={isOver ? `${text}, ${formatOver(percent(amount - limit))}` : text}
      data-tone={tone}
      data-over={isOver ? "" : undefined}
    >
      <span
        className="vps-progress__track"
        style={
          {
            "--share": Math.min(amount, limit) / scale,
            "--limit": limit / scale,
          } as CSSProperties
        }
      >
        <span className="vps-progress__fill" />
      </span>
      {isValueHidden ? null : <span className="vps-progress__value">{text}</span>}
    </span>
  );
}
