// What the two custom glyphs share (Linear ENG-006 §18.1): a 16-unit grid drawn at a
// size token, outlines at the icon stroke token, and a label unless it is decorative.
import type { ReactNode, SVGProps } from "react";
import { icon as iconTokens, size as sizeTokens } from "../tokens/generated/tokens";
import type { IconSize } from "../icons/Icon";

export interface GlyphProps {
  /** A size token: size.icon.sm, md or lg. */
  size?: IconSize;
  /** Replaces the default label, for example "Status: Blocked by legal". */
  label?: string;
  /** Hides the glyph from assistive technology. Use it when text sits beside it. */
  decorative?: boolean;
}

/** The grid every shape is drawn on; the size token scales it. */
export const glyphGrid = 16;

/** Outlines keep the stroke token's width at every size. */
export const outline = {
  strokeWidth: iconTokens.stroke,
  vectorEffect: "non-scaling-stroke",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} satisfies SVGProps<SVGElement>;

export function Glyph({
  size = "md",
  label,
  decorative,
  defaultLabel,
  data,
  children,
}: GlyphProps & {
  defaultLabel: string;
  data: Record<string, string>;
  children: ReactNode;
}) {
  const dimension = sizeTokens.icon[size];
  const name = decorative ? undefined : (label ?? defaultLabel);
  return (
    <svg
      viewBox={`0 0 ${glyphGrid} ${glyphGrid}`}
      role={name ? "img" : undefined}
      aria-label={name}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
      style={{ width: dimension, height: dimension, flexShrink: 0 }}
      {...data}
    >
      {children}
    </svg>
  );
}
