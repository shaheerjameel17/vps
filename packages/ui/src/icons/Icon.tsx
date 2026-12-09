import type { LucideIcon } from "lucide-react";
import {
  color,
  icon as iconTokens,
  size as sizeTokens,
} from "../tokens/generated/tokens";

export type IconSize = keyof typeof sizeTokens.icon;
export type IconColor = keyof typeof color.icon;

export const defaultIconSize: IconSize = "md";
export const defaultIconColor: IconColor = "default";

export interface IconProps {
  icon: LucideIcon;
  /** A size token: size.icon.sm, md or lg. */
  size?: IconSize;
  /** A colour token: color.icon.default, muted or inverse. */
  color?: IconColor;
  /** Names the icon for assistive technology. Leave it out when text sits beside it. */
  label?: string;
}

export function Icon({
  icon: Glyph,
  size = defaultIconSize,
  color: tone = defaultIconColor,
  label,
}: IconProps) {
  const dimension = sizeTokens.icon[size];
  return (
    <Glyph
      role={label ? "img" : undefined}
      aria-label={label}
      style={{
        width: dimension,
        height: dimension,
        color: color.icon[tone],
        strokeWidth: iconTokens.stroke,
        flexShrink: 0,
      }}
    />
  );
}
