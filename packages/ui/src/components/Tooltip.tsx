// Tooltip (Linear ENG-006 §14.3, §16; PLT-29). A light bubble with a label and optional
// keycaps. Opens on hover after a short delay and on keyboard focus at once; Escape
// closes it. React Aria Components gives the behaviour (ADR-013); the look is ours.
import { useEffect, useState, type ReactElement } from "react";
import {
  Tooltip as AriaTooltip,
  TooltipTrigger,
  VisuallyHidden,
} from "react-aria-components";
import {
  motionFast,
  motionInstant,
  motionTooltipDelay,
} from "../tokens/generated/numbers";
import type { Placement } from "../types";
import { Keycap } from "./Keycap";
import { useCoverableOpenState } from "./modalLayer";

/**
 * Milliseconds before hover opens a tooltip. Keyboard focus opens it at once, and so
 * does hovering a second trigger soon after the first. Read from `motion.tooltip-delay`
 * and `motion.instant` (ENG-006 §19.2).
 */
export const tooltipOpenDelay = motionTooltipDelay;
/** The bubble closes as soon as the pointer or focus leaves its trigger. */
export const tooltipCloseDelay = motionInstant;
/**
 * Upper bound on the exit animation (`motion.fast` + 100 ms) before a closed tooltip is
 * forcibly unmounted. Guards against React Aria's `useExitAnimation` swallowing an
 * `AbortError` when an exit animation is cancelled or interrupted under load (PLT-88).
 */
const tooltipExitGuardMs = motionFast + 100;

export interface TooltipRow {
  /** What the value is: "Week of 7 Dec". */
  label: string;
  /** The value, as text: "12 h free". Its figures line up from row to row. */
  value: string;
}

export interface TooltipProps {
  /** What the control does, in sentence case: "Create task". */
  label: string;
  /** A shortcut for the keycaps, such as "C" or "G then P". Never put it on the button. */
  shortcut?: string;
  /** A few rows of label and value under the label, such as the parts of a number. */
  rows?: readonly TooltipRow[];
  /** One Vulto button or icon button. It must be able to take focus. */
  children: ReactElement;
  /** Where the bubble sits beside the trigger. Above it unless set. */
  placement?: Placement;
  isDisabled?: boolean;
  /**
   * Controlled open state. Controlled overlays are owned by the caller and must close
   * themselves when a modal opens (ENG-006 §19.4; see `useIsModalOpen`).
   */
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

/** The bubble's content, apart from the overlay so it can be rendered and tested alone. */
export function TooltipContent({
  label,
  shortcut,
  rows,
}: Pick<TooltipProps, "label" | "shortcut" | "rows">) {
  const line = (
    <>
      <span className="vps-tooltip__label">{label}</span>
      {shortcut ? <Keycap keys={shortcut} /> : null}
    </>
  );
  if (!rows?.length) return line;
  // The bubble is read as one description, so hidden marks part the rows and their values.
  return (
    <span className="vps-tooltip__content">
      <span className="vps-tooltip__line">
        {line}
        <VisuallyHidden elementType="span">: </VisuallyHidden>
      </span>
      <span className="vps-tooltip__rows">
        {rows.map((row, index) => (
          <span key={`${index}-${row.label}`} className="vps-tooltip__row">
            <span className="vps-tooltip__row-label">{row.label}</span>
            <VisuallyHidden elementType="span">, </VisuallyHidden>
            <span className="vps-tooltip__row-value">{row.value}</span>
            <VisuallyHidden elementType="span">
              {index < rows.length - 1 ? "; " : ""}
            </VisuallyHidden>
          </span>
        ))}
      </span>
    </span>
  );
}

/** Accessible tooltip wrapping a focusable trigger, with optional shortcut keycaps. */
export function Tooltip({
  label,
  shortcut,
  rows,
  children,
  placement = "top",
  isDisabled,
  isOpen,
  defaultOpen,
  onOpenChange,
}: TooltipProps) {
  const [open, setOpen, covered] = useCoverableOpenState(
    isOpen,
    defaultOpen,
    onOpenChange,
  );
  const [allowExit, setAllowExit] = useState(open);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- arms exit-animation guard when tooltip opens
      setAllowExit(true);
      return undefined;
    }
    if (!allowExit) return undefined;
    if (covered && isOpen === undefined) {
      setAllowExit(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setAllowExit(false);
    }, tooltipExitGuardMs);
    return () => clearTimeout(timer);
  }, [open, allowExit, covered, isOpen]);

  const showTooltip = open || (allowExit && !(covered && isOpen === undefined));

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
      {showTooltip ? (
        <AriaTooltip
          className="vps-tooltip"
          placement={placement}
          data-react-aria-top-layer="true"
        >
          <TooltipContent label={label} shortcut={shortcut} rows={rows} />
        </AriaTooltip>
      ) : null}
    </TooltipTrigger>
  );
}
