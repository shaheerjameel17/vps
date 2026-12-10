// Popover (Linear ENG-006 §5, §6, §14.3; PLT-64). One shared surface for every overlay
// that floats beside its trigger: the Select list, the Menu and its submenus, and a
// general popover that holds anything else. Built on React Aria Components (ADR-013):
// positioning, outside press, Escape and focus return are React Aria's; the look is ours.
import type { PropsWithChildren, ReactElement, ReactNode } from "react";
import { Dialog, DialogTrigger, Popover as AriaPopover } from "react-aria-components";
import { resolvedThemes } from "../tokens/generated/tokens";
import type { Placement } from "../types";
import { useCoverableOpenState } from "./modalLayer";

/**
 * The gap between a trigger and its popover, in pixels. React Aria wants a number, so it
 * is read from the `space.4` token, which does not change with theme or density. It is
 * the gap PLT-60 first wrote as a literal in Select.
 */
export const popoverOffset = Number.parseFloat(resolvedThemes.light["space.popover-gap"]);

/**
 * How far a submenu moves up so that its first item lines up with the item that opened it:
 * the menu's padding plus its hairline, both from tokens.
 */
export const submenuAlignment = -(
  Number.parseFloat(resolvedThemes.light["space.4"]) +
  Number.parseFloat(resolvedThemes.light["border.width.default"])
);

export interface PopoverProps {
  /** Where the popover sits beside its trigger. Below it, aligned to its start, unless set. */
  placement?: Placement;
  /**
   * Controlled open state. Controlled overlays are owned by the caller and must close
   * themselves when a modal opens (ENG-006 §19.4; see `useIsModalOpen`).
   */
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** Moves the popover along the trigger's edge, in pixels. */
  crossOffset?: number;
  /** A class added to the surface's own. */
  className?: string;
  "aria-labelledby"?: string;
  /** Leaves the page usable while the popover is open: no outside press closes it. */
  isNonModal?: boolean;
  /** Overrides the token-derived gap to the trigger. */
  offset?: number;
  children: ReactNode;
}

/**
 * The surface a trigger opens: an opaque `bg.overlay` card with a hairline, elevation 2,
 * radius card and 4 px padding. It fades with `motion.fast` and does not move. It has no
 * content of its own: Select puts a list in it, Menu a menu, PopoverTrigger a dialog.
 */
export function Popover({
  offset = popoverOffset,
  placement = "bottom start",
  className,
  ...rest
}: PopoverProps) {
  return (
    <AriaPopover
      {...rest}
      offset={offset}
      placement={placement}
      className={className ? `vps-popover ${className}` : "vps-popover"}
    />
  );
}

/**
 * The same surface, in the page instead of floating, so that docs and tests can show a
 * menu or a panel without opening anything.
 */
export function PopoverSurface({ children }: PropsWithChildren) {
  return (
    <div className="vps-popover" data-static="">
      {children}
    </div>
  );
}

export interface PopoverTriggerProps extends Omit<PopoverProps, "children"> {
  /** One Vulto button or icon button, which opens the popover. */
  trigger: ReactElement;
  /** The popover's accessible name. The popover is a dialog and needs one. */
  label: string;
  children: ReactNode;
}

/**
 * A popover that holds anything: text, a form, a few buttons. It is a non-modal dialog
 * opened from `trigger`. For a list of actions use MenuTrigger, and for a single choice
 * use Select.
 */
export function PopoverTrigger({
  trigger,
  label,
  children,
  isOpen,
  defaultOpen,
  onOpenChange,
  ...popover
}: PopoverTriggerProps) {
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      {trigger}
      {/* The card has no role of its own: the nested dialog is the labelled thing. React Aria
          would label the card by the trigger, which assistive technology ignores on a
          role-less element and automated checks cannot judge, so the label is cleared. */}
      <Popover {...popover} isNonModal aria-labelledby="">
        <Dialog aria-label={label} className="vps-popover__dialog">
          {children}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
