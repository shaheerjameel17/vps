// Tooltip (Linear ENG-006 §14.3, §16; PLT-29). A light bubble with a label and optional
// keycaps. Opens on hover after a short delay and on keyboard focus at once; Escape
// closes it. React Aria Components gives the behaviour (ADR-013); the look is ours.
import type { ReactElement } from "react";
import { Tooltip as AriaTooltip, TooltipTrigger } from "react-aria-components";
import type { Placement } from "../types";
import { Keycap } from "./Keycap";
import { useCoverableOpenState } from "./modalLayer";
import type { Platform } from "./shortcut";
import "./Tooltip.css";

/**
 * Milliseconds before hover opens a tooltip. Keyboard focus opens it at once, and so
 * does hovering a second trigger soon after the first. ENG-006 gives no number; this is
 * a short delay, set here once.
 */
export const tooltipOpenDelay = 400;
/** The bubble closes as soon as the pointer or focus leaves its trigger. */
export const tooltipCloseDelay = 0;

export interface TooltipProps {
  /** What the control does, in sentence case: "Create task". */
  label: string;
  /** A shortcut for the keycaps, such as "C" or "G then P". Never put it on the button. */
  shortcut?: string;
  /** One Vulto button or icon button. It must be able to take focus. */
  children: ReactElement;
  /** Where the bubble sits beside the trigger. Above it unless set. */
  placement?: Placement;
  isDisabled?: boolean;
  /** Controlled open state, for docs that show the open bubble. */
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** Overrides the detected platform for Mod in the shortcut. */
  platform?: Platform;
}

/** The bubble's content, apart from the overlay so it can be rendered and tested alone. */
export function TooltipContent({
  label,
  shortcut,
  platform,
}: Pick<TooltipProps, "label" | "shortcut" | "platform">) {
  return (
    <>
      <span className="vps-tooltip__label">{label}</span>
      {shortcut ? <Keycap keys={shortcut} platform={platform} /> : null}
    </>
  );
}

export function Tooltip({
  label,
  shortcut,
  children,
  placement = "top",
  isDisabled,
  isOpen,
  defaultOpen,
  onOpenChange,
  platform,
}: TooltipProps) {
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  return (
    <TooltipTrigger
      delay={tooltipOpenDelay}
      closeDelay={tooltipCloseDelay}
      isDisabled={isDisabled}
      isOpen={open}
      onOpenChange={setOpen}
    >
      {children}
      {/* Top layer: React Aria makes everything outside an open modal inert, and a tooltip
          is drawn outside the dialog its trigger is in. */}
      <AriaTooltip
        className="vps-tooltip"
        placement={placement}
        data-react-aria-top-layer="true"
      >
        <TooltipContent label={label} shortcut={shortcut} platform={platform} />
      </AriaTooltip>
    </TooltipTrigger>
  );
}
