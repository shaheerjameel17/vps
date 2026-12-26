// Label chip (Linear ENG-006 §6, §13.3, §13.4, §14.1, §22.2, §22.5; PLT-61, PLT-157): a
// coloured dot, or an icon or avatar in its place, and text in a quiet pill. It is static, so it needs no React Aria (ADR-013 §3.4).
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
  /** A colour key, not a colour value. It colours the dot, so it does nothing with `leading`. */
  color?: LabelChipColor;
  /**
   * An `Icon` at size `sm` or an `Avatar` at size `xs`, in place of the dot: a team, an
   * owner, a project. Decoration: it is hidden from assistive technology, so the text says it.
   */
  leading?: ReactNode;
}

/** Compact chip for labels and tags: a coloured dot, or an icon or avatar, and text. */
export function LabelChip({
  children,
  color: dotColor = defaultLabelChipColor,
  leading,
}: LabelChipProps) {
  return (
    <span className="vps-label-chip" data-color={dotColor} data-shape="pill">
      {leading ? (
        <span className="vps-label-chip__leading" aria-hidden="true">
          {leading}
        </span>
      ) : (
        <span className="vps-label-chip__dot" aria-hidden="true" />
      )}
      <span className="vps-label-chip__text">{children}</span>
    </span>
  );
}
