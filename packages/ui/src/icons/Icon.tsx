import type { ComponentType, CSSProperties, SVGAttributes } from "react";
import {
  color,
  icon as iconTokens,
  size as sizeTokens,
} from "../tokens/generated/tokens";

declare const registryIcon: unique symbol;

/** Props accepted by every icon component in the `@vps/ui` registry. */
export interface RegistryIconProps extends SVGAttributes<SVGSVGElement> {
  size?: string | number;
  strokeWidth?: string | number;
  color?: string;
  style?: CSSProperties;
}

/**
 * A branded icon component from the `@vps/ui` registry (ENG-006 §18, ADR-013).
 * Consumers import icons from `@vps/ui` rather than `lucide-react` directly.
 */
export type RegistryIcon = ComponentType<RegistryIconProps> & {
  readonly [registryIcon]: true;
};

export type IconSize = keyof typeof sizeTokens.icon;
export type IconColor = keyof typeof color.icon;
/** `inherit` takes the colour of the surrounding text, as buttons need (ENG-006 §14.1). */
export type IconTone = IconColor | "inherit";

export const defaultIconSize: IconSize = "md";
export const defaultIconColor: IconColor = "default";

export interface IconProps {
  icon: RegistryIcon;
  /** A size token: size.icon.sm, md or lg. */
  size?: IconSize;
  /** A colour token: color.icon.default, muted or inverse, or `inherit` for the text colour. */
  color?: IconTone;
  /** Names the icon for assistive technology. Leave it out when text sits beside it. */
  label?: string;
}

/** Renders a registered icon glyph at a design-system icon size and token color. */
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
        color: tone === "inherit" ? "currentColor" : color.icon[tone],
        strokeWidth: iconTokens.stroke,
        flexShrink: 0,
      }}
    />
  );
}
