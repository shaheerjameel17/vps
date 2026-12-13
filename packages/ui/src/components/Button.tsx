// Button and Icon button (Linear ENG-006 §6, §14.1, §16; PLT-29, PLT-31). Built on React
// Aria Components, which supplies press, focus and pending behaviour and the data
// attributes the stylesheet reads (ADR-013).
import { useContext } from "react";
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import { Button as AriaButton, ProgressBar } from "react-aria-components";
import { Icon, type IconSize } from "../icons";
import type { Placement } from "../types";
import { OpenTooltipsContext } from "./OpenTooltips";
import { SpinnerGlyph } from "./Spinner";
import { Tooltip } from "./Tooltip";

export const buttonVariants = ["primary", "secondary", "ghost", "danger"] as const;
export type ButtonVariant = (typeof buttonVariants)[number];

/** The size.control.* tokens. */
export const buttonSizes = ["sm", "md", "lg"] as const;
export type ButtonSize = (typeof buttonSizes)[number];

export const defaultButtonVariant: ButtonVariant = "secondary";
export const defaultButtonSize: ButtonSize = "md";

/** Behaviour every button shares. Appearance comes from `variant` and `size` only. */
interface SharedProps {
  /** Runs on a click, a tap, Enter or Space. */
  onPress?: () => void;
  isDisabled?: boolean;
  type?: "button" | "submit" | "reset";
  form?: string;
  id?: string;
  autoFocus?: boolean;
  "aria-describedby"?: string;
  "aria-controls"?: string;
  "aria-expanded"?: boolean | "true" | "false";
  "aria-haspopup"?:
    boolean | "menu" | "listbox" | "tree" | "grid" | "dialog" | "true" | "false";
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** A button's icons are one step down from the control, as Linear's are (§5: 14 · 16). */
const iconSizeFor: Record<ButtonSize, IconSize> = { sm: "sm", md: "md", lg: "md" };

export interface ButtonProps extends SharedProps {
  children: ReactNode;
  /** An icon before the label. */
  iconStart?: RegistryIcon;
  /** An icon after the label. */
  iconEnd?: RegistryIcon;
  /**
   * Shows a spinner in place of the label, keeps the width, ignores presses and tells
   * screen readers the button is busy. Focus stays where it was.
   */
  isPending?: boolean;
  /** What a screen reader hears while the button is busy. */
  pendingLabel?: string;
}

/**
 * The spinner is React Aria's indeterminate progress bar. A button in its pending state
 * names it in the announcement, so screen readers hear the button and "Loading".
 */
function Spinner({ size, label }: { size: IconSize; label: string }) {
  return (
    <ProgressBar className="vps-button__spinner" aria-label={label} isIndeterminate>
      <SpinnerGlyph size={size} />
    </ProgressBar>
  );
}

/** Action button built on React Aria Button with variant, size, icon, and loading states. */
export function Button({
  variant = defaultButtonVariant,
  size = defaultButtonSize,
  iconStart,
  iconEnd,
  isPending = false,
  pendingLabel = "Loading",
  onPress,
  children,
  ...behaviour
}: ButtonProps) {
  const iconSize = iconSizeFor[size];
  return (
    <AriaButton
      {...behaviour}
      onPress={onPress && (() => onPress())}
      className="vps-button"
      data-variant={variant}
      data-size={size}
      data-shape="pill"
      isPending={isPending}
    >
      <span className="vps-button__content">
        {iconStart ? <Icon icon={iconStart} size={iconSize} color="inherit" /> : null}
        {children}
        {iconEnd ? <Icon icon={iconEnd} size={iconSize} color="inherit" /> : null}
      </span>
      {isPending ? <Spinner size={iconSize} label={pendingLabel} /> : null}
    </AriaButton>
  );
}

export interface IconButtonProps extends SharedProps {
  icon: RegistryIcon;
  /**
   * What the button does. Required: it is the accessible name and the text of the
   * tooltip, and an icon-only control without one cannot be used by a screen reader.
   */
  label: string;
  /** Shown in the tooltip as keycaps, such as "C" or "Mod+K". Never on the button. */
  shortcut?: string;
  tooltipPlacement?: Placement;
  /** An icon button has no children: its icon and name come from the props above. */
  children?: never;
  "aria-label"?: never;
}

/** Square icon-only button requiring an accessible `label` and optional shortcut tooltip. */
export function IconButton({
  icon,
  label,
  shortcut,
  tooltipPlacement,
  variant = defaultButtonVariant,
  size = defaultButtonSize,
  onPress,
  ...behaviour
}: IconButtonProps) {
  return (
    <Tooltip
      label={label}
      shortcut={shortcut}
      placement={tooltipPlacement}
      isOpen={useContext(OpenTooltipsContext)}
    >
      <AriaButton
        {...behaviour}
        onPress={onPress && (() => onPress())}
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
