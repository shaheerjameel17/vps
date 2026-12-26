// Peek panel (Linear ENG-006 §5, §6, §7, §8, §13.4, §14.2, §15.2, §16 item 4; PRD-008 §4, §5;
// ADR-013; PLT-76). A floating card docked to the inline end of the content area. It is not
// modal: no scrim, no focus trap, and the list behind it stays usable.
//
// It is a role="dialog" with aria-modal="false", not a complementary region. It is opened by
// a person, takes focus, closes with Escape and gives focus back, which is the APG's
// non-modal dialog (and §6 lists the peek under overlays). A complementary landmark is for
// content that is part of the page from the start, which the Side panel is.
//
// Keys, while it is open: Escape closes it from anywhere on the page, and J and K step to the
// next and previous item (PRD-008 §5 list keys). A key another control has used, a modal, a
// menu, a list box or a text field keeps its own meaning.
import { useCallback, useEffect, useRef, type FocusEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "../icons";
import { Breadcrumb, type BreadcrumbItem } from "./Breadcrumb";
import { IconButton } from "./Button";
import { useControlledState } from "./internal/useControlledState";
import { useFocusReturn } from "./internal/useFocusReturn";
import { hasOpenModal, useIsModalOpen } from "./modalLayer";

/** The list keys of PRD-008 §5 that step through items, and the key that closes. */
export const peekKeys = { previous: "K", next: "J", close: "Esc" } as const;

export type PeekBreadcrumbItem = BreadcrumbItem;

export type PeekPanelPosition = "container" | "viewport";

export interface PeekPanelProps {
  /** Ancestors first, the item shown last: "Harbour audit", then the task. */
  breadcrumb: readonly PeekBreadcrumbItem[];
  /** The panel's accessible name. It is the current breadcrumb item's label unless set. */
  "aria-label"?: string;
  /** Names the breadcrumb's nav landmark. */
  breadcrumbLabel?: string;
  /** Controlled: whether the panel is shown. */
  isOpen?: boolean;
  /** Uncontrolled: whether the panel starts shown. It does not take focus when it does. */
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** Steps to the item before. With `onNext`, it adds the previous and next buttons. */
  onPrevious?: () => void;
  /** Steps to the item after. */
  onNext?: () => void;
  /** At the first item. */
  isPreviousDisabled?: boolean;
  /** At the last item. */
  isNextDisabled?: boolean;
  /** Icon buttons and a "…" menu, before the close button. */
  actions?: ReactNode;
  /**
   * Where focus goes on close, when it is not the element that opened the panel: a list row
   * that J and K have moved to, say.
   */
  returnFocus?: () => HTMLElement | null | undefined;
  /**
   * What the card is docked to. `container`: the nearest positioned ancestor, so give the
   * content area a height. `viewport`: the window, so the card keeps the window's height and
   * its place while a long page or list scrolls under it.
   */
  position?: PeekPanelPosition;
  /** The body, which scrolls. Long text reads in `type.reading` (§15.2). */
  children: ReactNode;
}

/** What focus goes to when the panel opens: the panel itself, which then says its name. */
const focusableByScript = -1;
/** The body is a tab stop, so a keyboard user can scroll it. */
const focusableInOrder = 0;

function isTyping(target: Element): boolean {
  return (
    target.closest(
      "input, textarea, select, [contenteditable]:not([contenteditable='false'])",
    ) !== null
  );
}

/** Slide-over preview panel with breadcrumb, previous/next navigation, and `J`/`K`/`Escape` keys. */
export function PeekPanel({
  breadcrumb,
  "aria-label": ariaLabel,
  breadcrumbLabel = "Peek breadcrumb",
  isOpen,
  defaultOpen = false,
  onOpenChange,
  onPrevious,
  onNext,
  isPreviousDisabled = false,
  isNextDisabled = false,
  actions,
  returnFocus,
  position = "container",
  children,
}: PeekPanelProps) {
  const [open, setOpen] = useControlledState(isOpen, defaultOpen, onOpenChange);
  const panelRef = useRef<HTMLDivElement>(null);
  const hasStepped = useRef(false);
  const hadFocus = useRef(false);
  const current = breadcrumb.at(-1)?.label ?? "";
  const stepping = onPrevious !== undefined || onNext !== undefined;

  // Focus moves into the panel when it opens. If it is closed from outside while focus was in
  // it, focus goes back to the element that opened it rather than being lost.
  const openerRef = useFocusReturn(open, {
    initialOpen: isOpen === undefined && defaultOpen,
    containerRef: panelRef,
    onOpen: () => panelRef.current?.focus({ preventScroll: true }),
    shouldRestore: () => {
      if (hadFocus.current && document.activeElement === document.body) {
        hadFocus.current = false;
        return true;
      }
      return false;
    },
  });

  const close = useCallback(() => {
    const target = returnFocus?.() ?? openerRef.current;
    hadFocus.current = false;
    setOpen(false);
    if (target?.isConnected) target.focus();
  }, [returnFocus, setOpen, openerRef]);

  // A step button that reaches the end is disabled, and a disabled button drops focus. After
  // a step, keep focus in the panel.
  useEffect(() => {
    if (!hasStepped.current) return;
    hasStepped.current = false;
    const active = document.activeElement;
    const lost =
      active === document.body ||
      (active?.matches(":disabled") && panelRef.current?.contains(active));
    if (lost) panelRef.current?.focus({ preventScroll: true });
  }, [isPreviousDisabled, isNextDisabled]);

  const step = useCallback((run: (() => void) | undefined) => {
    hasStepped.current = true;
    run?.();
  }, []);

  const keys = useRef({ close, onPrevious, onNext, isPreviousDisabled, isNextDisabled });
  useEffect(() => {
    keys.current = { close, onPrevious, onNext, isPreviousDisabled, isNextDisabled };
  });

  const modalOpen = useIsModalOpen();

  useEffect(() => {
    if (!open || modalOpen || !stepping) return undefined;
    const onStepKeyCapture = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const key = event.key.toUpperCase();
      if (key !== peekKeys.previous && key !== peekKeys.next) return;
      const target = event.target instanceof Element ? event.target : document.body;
      // An overlay of its own (a menu, a list box, another dialog) keeps its own type-ahead.
      const overlay = target.closest('[role="menu"], [role="listbox"], [role="dialog"]');
      if (overlay && overlay !== panelRef.current) return;
      if (hasOpenModal()) return;
      if (isTyping(target)) return;
      const latest = keys.current;
      event.preventDefault();
      event.stopPropagation();
      if (key === peekKeys.previous && !latest.isPreviousDisabled) {
        step(latest.onPrevious);
      } else if (key === peekKeys.next && !latest.isNextDisabled) {
        step(latest.onNext);
      }
    };
    document.addEventListener("keydown", onStepKeyCapture, true);
    return () => document.removeEventListener("keydown", onStepKeyCapture, true);
  }, [open, modalOpen, stepping, step]);

  useEffect(() => {
    if (!open || modalOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : document.body;
      // An overlay of its own (a menu, a list box, another dialog) has these keys.
      const overlay = target.closest('[role="menu"], [role="listbox"], [role="dialog"]');
      if (overlay && overlay !== panelRef.current) return;
      if (hasOpenModal()) return;
      if (event.key === "Escape") {
        if (isTyping(target) && !panelRef.current?.contains(target)) return;
        event.preventDefault();
        keys.current.close();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, modalOpen]);

  if (!open) return null;

  const onFocus = () => {
    hadFocus.current = true;
  };
  const onBlur = (event: FocusEvent) => {
    const next = event.relatedTarget;
    if (next instanceof Node && !event.currentTarget.contains(next)) {
      hadFocus.current = false;
    }
  };

  return (
    <div
      ref={panelRef}
      className="vps-peek"
      data-position={position}
      role="dialog"
      aria-modal="false"
      aria-label={ariaLabel ?? current}
      tabIndex={focusableByScript}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="vps-peek__header">
        <Breadcrumb
          items={breadcrumb}
          label={breadcrumbLabel}
          currentKind="location"
          className="vps-peek__breadcrumb"
        />
        <div className="vps-peek__controls">
          {stepping ? (
            <>
              <IconButton
                icon={ChevronLeft}
                label="Previous"
                shortcut={peekKeys.previous}
                isDisabled={isPreviousDisabled}
                onPress={() => step(onPrevious)}
                variant="ghost"
                size="sm"
              />
              <IconButton
                icon={ChevronRight}
                label="Next"
                shortcut={peekKeys.next}
                isDisabled={isNextDisabled}
                onPress={() => step(onNext)}
                variant="ghost"
                size="sm"
              />
            </>
          ) : null}
          {actions}
          <IconButton
            icon={X}
            label="Close"
            shortcut={peekKeys.close}
            onPress={close}
            variant="ghost"
            size="sm"
          />
        </div>
      </div>
      <div
        className="vps-peek__body"
        role="group"
        aria-label={`${current}, details`}
        tabIndex={focusableInOrder}
      >
        {children}
      </div>
    </div>
  );
}
