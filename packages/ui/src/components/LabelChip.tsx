// Label chip (Linear ENG-006 §6, §13.3, §13.4, §14.1; PLT-61): a coloured dot and text in a
// pill with a hairline and no fill. It is static, so it needs no React Aria (ADR-013 §3.4).
// It is named LabelChip because `Label` is the form field label of PLT-60.
import type { ReactNode } from "react";
import { color } from "../tokens/generated/tokens";

/**
 * The dot colours: the ten categorical colours of ENG-006 §3.3, or neutral. The dot is
 * always next to the text, never alone, as §3.3 requires. There is no free colour: a
 * label's colour is one of these keys, and the stylesheet maps each to its token.
 */
export const labelChipColors = [
  "neutral",
  ...(Object.keys(color.data.cat) as (keyof typeof color.data.cat)[]),
] as const;
export type LabelChipColor = (typeof labelChipColors)[number];

export const defaultLabelChipColor: LabelChipColor = "neutral";

export interface LabelChipProps {
  /** The label's text, in sentence case. The dot never replaces it. */
  children: ReactNode;
  /** A colour key, not a colour value. */
  color?: LabelChipColor;
}

/** Compact coloured dot chip for categorical labels and tags. */
export function LabelChip({
  children,
  color: dotColor = defaultLabelChipColor,
}: LabelChipProps) {
  return (
    <span className="vps-label-chip" data-color={dotColor} data-shape="pill">
      <span className="vps-label-chip__dot" aria-hidden="true" />
      <span className="vps-label-chip__text">{children}</span>
    </span>
  );
}
