// Button and Icon button (Linear ENG-006 §6, §14.1, §16; PLT-29, PLT-31). Built on React
// Aria Components, which supplies press, focus and pending behaviour and the data
// attributes the stylesheet reads (ADR-013).
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  ProgressBar,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import { Icon, type IconSize } from "../icons";
import "./Button.css";
import { Tooltip, type TooltipPlacement } from "./Tooltip";
import type { Platform } from "./shortcut";

export const buttonVariants = ["primary", "secondary", "ghost", "danger"] as const;
export type ButtonVariant = (typeof buttonVariants)[number];

/** The size.control.* tokens. */
export const buttonSizes = ["sm", "md", "lg"] as const;
export type ButtonSize = (typeof buttonSizes)[number];

export const defaultButtonVariant: ButtonVariant = "secondary";
export const defaultButtonSize: ButtonSize = "md";

/** Behaviour every button shares. Appearance comes from `variant` and `size` only. */
type SharedProps = Pick<
  AriaButtonProps,
  | "onPress"
  | "isDisabled"
  | "type"
  | "form"
  | "id"
  | "autoFocus"
  | "aria-describedby"
  | "aria-controls"
  | "aria-expanded"
  | "aria-haspopup"
> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

/** A button's icons are one step down from the control, as Linear's are (§5: 14 · 16). */
const iconSizeFor: Record<ButtonSize, IconSize> = { sm: "sm", md: "md", lg: "md" };

export interface ButtonProps extends SharedProps {
  children: ReactNode;
  /** An icon before the label. */
  iconStart?: LucideIcon;
  /** An icon after the label. */
  iconEnd?: LucideIcon;
  /**
   * Shows a spinner in place of the label, keeps the width, ignores presses and tells
   * screen readers the button is busy. Focus stays where it was.
   */
  isLoading?: boolean;
  /** What a screen reader hears while the button is busy. */
  loadingLabel?: string;
}

/**
 * The spinner is React Aria's indeterminate progress bar. A button in its pending state
 * names it in the announcement, so screen readers hear the button and "Loading".
 */
function Spinner({ size, label }: { size: IconSize; label: string }) {
  return (
    <ProgressBar
      className="vps-button__spinner"
      aria-label={label}
      isIndeterminate
      data-size={size}
    >
      <svg viewBox="0 0 16 16" focusable="false" aria-hidden="true">
        <circle className="vps-button__spinner-track" cx="8" cy="8" r="6" />
        <circle className="vps-button__spinner-arc" cx="8" cy="8" r="6" />
      </svg>
    </ProgressBar>
  );
}

export function Button({
  variant = defaultButtonVariant,
  size = defaultButtonSize,
  iconStart,
  iconEnd,
  isLoading = false,
  loadingLabel = "Loading",
  children,
  ...behaviour
}: ButtonProps) {
  const iconSize = iconSizeFor[size];
  return (
    <AriaButton
      {...behaviour}
      className="vps-button"
      data-variant={variant}
      data-size={size}
      data-shape="pill"
      isPending={isLoading}
    >
      <span className="vps-button__content">
        {iconStart ? <Icon icon={iconStart} size={iconSize} color="inherit" /> : null}
        {children}
        {iconEnd ? <Icon icon={iconEnd} size={iconSize} color="inherit" /> : null}
      </span>
      {isLoading ? <Spinner size={iconSize} label={loadingLabel} /> : null}
    </AriaButton>
  );
}

export interface IconButtonProps extends SharedProps {
  icon: LucideIcon;
  /**
   * What the button does. Required: it is the accessible name and the text of the
   * tooltip, and an icon-only control without one cannot be used by a screen reader.
   */
  label: string;
  /** Shown in the tooltip as keycaps, such as "C" or "Mod+K". Never on the button. */
  shortcut?: string;
  tooltipPlacement?: TooltipPlacement;
  /** Overrides the detected platform for Mod in the shortcut. */
  platform?: Platform;
  /** Opens the tooltip without hover or focus, for docs. */
  tooltipOpen?: boolean;
  /** An icon button has no children: its icon and name come from the props above. */
  children?: never;
  "aria-label"?: never;
}

export function IconButton({
  icon,
  label,
  shortcut,
  tooltipPlacement,
  platform,
  tooltipOpen,
  variant = defaultButtonVariant,
  size = defaultButtonSize,
  ...behaviour
}: IconButtonProps) {
  return (
    <Tooltip
      label={label}
      shortcut={shortcut}
      placement={tooltipPlacement}
      platform={platform}
      isOpen={tooltipOpen}
    >
      <AriaButton
        {...behaviour}
        className="vps-button"
        aria-label={label}
        data-variant={variant}
        data-size={size}
        data-shape="circle"
      >
        <Icon icon={icon} size={iconSizeFor[size]} color="inherit" />
      </AriaButton>
    </Tooltip>
  );
}
