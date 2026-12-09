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
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";
import { Breadcrumb, Breadcrumbs, Link } from "react-aria-components";
import { ChevronLeft, ChevronRight, Icon, X } from "../icons";
import { IconButton } from "./Button";
import { isAnotherModalOpen } from "./commandPaletteShortcut";
import "./PeekPanel.css";
import type { Platform } from "./shortcut";

/** The list keys of PRD-008 §5 that step through items, and the key that closes. */
export const peekKeys = { previous: "K", next: "J", close: "Esc" } as const;

export interface PeekBreadcrumbItem {
  label: string;
  /** Where an ancestor goes. The last item is the current one and needs none. */
  href?: string;
}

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
  /** The body, which scrolls. Long text reads in `type.reading` (§15.2). */
  children: ReactNode;
  /** Overrides the detected platform in the tooltips, for docs and tests. */
  platform?: Platform;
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

export function PeekPanel({
  breadcrumb,
  "aria-label": ariaLabel,
  breadcrumbLabel = "Breadcrumb",
  isOpen,
  defaultOpen = false,
  onOpenChange,
  onPrevious,
  onNext,
  isPreviousDisabled = false,
  isNextDisabled = false,
  actions,
  returnFocus,
  children,
  platform,
}: PeekPanelProps) {
  const [openByDefault, setOpenByDefault] = useState(defaultOpen);
  const open = isOpen ?? openByDefault;
  const panelRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const hasStepped = useRef(false);
  const hadFocus = useRef(false);
  const wasOpen = useRef(isOpen === undefined && defaultOpen);
  const current = breadcrumb.at(-1)?.label ?? "";
  const stepping = onPrevious !== undefined || onNext !== undefined;

  const close = useCallback(() => {
    const target = returnFocus?.() ?? openerRef.current;
    hadFocus.current = false;
    if (isOpen === undefined) setOpenByDefault(false);
    onOpenChange?.(false);
    if (target?.isConnected) target.focus();
  }, [returnFocus, isOpen, onOpenChange]);

  // Focus moves into the panel when it opens. If it is closed from outside while focus was in
  // it, focus goes back to the element that opened it rather than being lost.
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    if (open) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && !panelRef.current?.contains(active)) {
        openerRef.current = active;
      }
      panelRef.current?.focus({ preventScroll: true });
    } else if (hadFocus.current && document.activeElement === document.body) {
      hadFocus.current = false;
      openerRef.current?.focus();
    }
  }, [open]);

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

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : document.body;
      // An overlay of its own (a menu, a list box, another dialog) has these keys.
      const overlay = target.closest('[role="menu"], [role="listbox"], [role="dialog"]');
      if (overlay && overlay !== panelRef.current) return;
      if (isAnotherModalOpen()) return;
      const key = event.key.toUpperCase();
      const latest = keys.current;
      if (event.key === "Escape") {
        event.preventDefault();
        latest.close();
      } else if (isTyping(target) || event.repeat) {
        return;
      } else if (key === peekKeys.previous && !latest.isPreviousDisabled) {
        step(latest.onPrevious);
      } else if (key === peekKeys.next && !latest.isNextDisabled) {
        step(latest.onNext);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, step]);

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
      role="dialog"
      aria-modal="false"
      aria-label={ariaLabel ?? current}
      tabIndex={focusableByScript}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="vps-peek__header">
        <nav className="vps-peek__breadcrumb" aria-label={breadcrumbLabel}>
          <Breadcrumbs className="vps-peek__crumbs">
            {breadcrumb.map((item, index) => (
              <Breadcrumb key={index} className="vps-peek__crumb">
                {({ isCurrent }) => (
                  <>
                    <Link
                      className="vps-peek__link"
                      href={isCurrent ? undefined : item.href}
                    >
                      <span className="vps-peek__crumb-text" title={item.label}>
                        {item.label}
                      </span>
                    </Link>
                    {isCurrent ? null : (
                      <span className="vps-peek__separator" aria-hidden="true">
                        <Icon icon={ChevronRight} size="sm" color="inherit" />
                      </span>
                    )}
                  </>
                )}
              </Breadcrumb>
            ))}
          </Breadcrumbs>
        </nav>
        <div className="vps-peek__controls">
          {stepping ? (
            <>
              <IconButton
                icon={ChevronLeft}
                label="Previous"
                shortcut={peekKeys.previous}
                platform={platform}
                isDisabled={isPreviousDisabled}
                onPress={() => step(onPrevious)}
                variant="ghost"
                size="sm"
              />
              <IconButton
                icon={ChevronRight}
                label="Next"
                shortcut={peekKeys.next}
                platform={platform}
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
            platform={platform}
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
