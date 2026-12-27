// App shell (Linear ENG-006 §7, §14.2, §14.5, §15.3, §19.2, §19.5, §19.7; ADR-013; PLT-50).
// The outer application frame: a skip-to-content link (first focusable element), the sidebar
// navigation landmark on bg.canvas, and the inset content panel 8 px in from the edges
// (radius.panel, border.subtle hairline, elevation.1) holding an optional PageHeader and the
// main content landmark. Below the collapse width (size.nav.sidebar + size.overlay.dialog-md)
// the sidebar moves into a modal overlay drawer opened from the toggle in PageHeader or
// AppShellSidebarToggle.
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { FocusScope } from "react-aria/FocusScope";
import { useLocale } from "react-aria-components";
import { PanelLeft, X } from "../icons";
import { appShellCollapseWidth, mobileBarMaxWidth } from "./breakpoints";
import type { Placement } from "../types";
import { IconButton, type ButtonSize, type ButtonVariant } from "./Button";
import { useControlledState } from "./internal/useControlledState";
import { useFocusReturn } from "./internal/useFocusReturn";
import { isTopModal, ModalContext, useModalLayer } from "./modalLayer";

export { appShellCollapseWidth };

/** Programmatically focusable target for the skip-to-content link. */
const focusableByScript = -1;

export type AppShellSidebarMode = "auto" | "docked" | "overlay";

interface AppShellContextValue {
  /** True when the sidebar is collapsed into an overlay drawer rather than docked. */
  isOverlay: boolean;
  /** True when the overlay sidebar drawer is currently open. */
  isSidebarOpen: boolean;
  setSidebarOpen: (isOpen: boolean) => void;
  drawerId: string;
  toggleLabel: string;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

/** Reads the enclosing AppShell's responsive sidebar state, or null outside an AppShell. */
export function useAppShell(): AppShellContextValue | null {
  return useContext(AppShellContext);
}

export interface AppShellSidebarToggleProps {
  /** Accessible name and tooltip of the toggle button. */
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  tooltipPlacement?: Placement;
}

/**
 * Opens and closes the collapsed sidebar drawer inside an `AppShell`. Renders only when the
 * enclosing shell is in overlay mode; `PageHeader` renders this automatically when placed in
 * an `AppShell`.
 */
export function AppShellSidebarToggle({
  label,
  variant = "ghost",
  size = "sm",
  tooltipPlacement,
}: AppShellSidebarToggleProps) {
  const shell = useAppShell();
  if (!shell || !shell.isOverlay) return null;
  return (
    <IconButton
      icon={PanelLeft}
      label={label ?? shell.toggleLabel}
      variant={variant}
      size={size}
      tooltipPlacement={tooltipPlacement}
      aria-expanded={shell.isSidebarOpen}
      aria-controls={shell.drawerId}
      onPress={() => shell.setSidebarOpen(!shell.isSidebarOpen)}
    />
  );
}

export interface AppShellProps {
  /** The navigation sidebar, typically a `Sidebar` with a `SidebarSwitcher`. */
  sidebar: ReactNode;
  /** Optional `PageHeader` rendered edge to edge at the top of the inset content panel. */
  header?: ReactNode;
  /** The main page content inside the inset panel, 8 px from the panel edges and below tabs. */
  children: ReactNode;
  /** A `MobileBar`, shown under the content while the shell is 640 px wide or less. */
  mobileBar?: ReactNode;
  /** Text of the skip-to-content link, which is always the first focusable element. */
  skipLabel?: string;
  /** Accessible name of the `main` landmark when the page has no visible heading yet. */
  mainLabel?: string;
  /** Accessible name of the modal drawer dialog when the sidebar collapses on narrow widths. */
  sidebarDrawerLabel?: string;
  /** Accessible name and tooltip of the collapsed-sidebar toggle button. */
  sidebarToggleLabel?: string;
  /**
   * Controls whether the sidebar is docked beside the panel or collapsed into an overlay
   * drawer. Defaults to `"auto"`, which collapses below `appShellCollapseWidth`.
   */
  sidebarMode?: AppShellSidebarMode;
  /** Controlled open state of the overlay sidebar drawer. */
  isSidebarOpen?: boolean;
  /** Uncontrolled initial open state of the overlay sidebar drawer. */
  defaultSidebarOpen?: boolean;
  /** Called when the overlay sidebar drawer opens or closes. */
  onSidebarOpenChange?: (isOpen: boolean) => void;
}

/** Top-level application frame with a persistent sidebar, responsive drawer, header, and main area. */
export function AppShell({
  sidebar,
  header,
  children,
  mobileBar,
  skipLabel = "Skip to content",
  mainLabel,
  sidebarDrawerLabel = "Navigation",
  sidebarToggleLabel = "Open navigation",
  sidebarMode = "auto",
  isSidebarOpen,
  defaultSidebarOpen = false,
  onSidebarOpenChange,
}: AppShellProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const mainId = useId();
  const drawerId = useId();
  const [measuredNarrow, setMeasuredNarrow] = useState(false);
  const [measuredMobile, setMeasuredMobile] = useState(false);
  const hasMobileBar = mobileBar !== undefined && mobileBar !== null;
  const [sidebarOpen, setSidebarOpen] = useControlledState(
    isSidebarOpen,
    defaultSidebarOpen,
    onSidebarOpenChange,
  );

  useEffect(() => {
    if (sidebarMode !== "auto" && !hasMobileBar) return undefined;
    const node = shellRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const measure = () => {
      const width = node.getBoundingClientRect().width;
      if (width === 0) return;
      setMeasuredNarrow(width < appShellCollapseWidth);
      setMeasuredMobile(width <= mobileBarMaxWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [sidebarMode, hasMobileBar]);

  const { direction } = useLocale();
  const isOverlay =
    sidebarMode === "overlay" || (sidebarMode === "auto" && measuredNarrow);
  const open = isOverlay ? sidebarOpen : false;
  const isMobile = hasMobileBar && measuredMobile;
  const drawerModalId = useModalLayer(open);

  // Close an uncontrolled drawer if the shell widens back to docked mode.
  useEffect(() => {
    if (!isOverlay && isSidebarOpen === undefined && sidebarOpen) {
      setSidebarOpen(false);
    }
  }, [isOverlay, isSidebarOpen, sidebarOpen, setSidebarOpen]);

  // Remember the trigger element when the overlay drawer opens and restore focus on close.
  useFocusReturn(open, {
    clearOnClose: true,
    onOpen: () => {
      sidebarRef.current?.focus({ preventScroll: true });
    },
  });

  // Bubble-phase Escape handler (ENG-006 §20.3, PLT-110 A-11): let nested menus, popovers,
  // tooltips, listboxes and dialogs opened from the drawer consume Escape first, and only
  // close the drawer when it is the topmost modal layer.
  useEffect(() => {
    if (!isOverlay || !open || !drawerModalId) return undefined;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (!isTopModal(drawerModalId)) return;
      const target = event.target instanceof Element ? event.target : document.body;
      const overlay = target.closest('[role="menu"], [role="listbox"], [role="dialog"]');
      if (overlay && overlay !== sidebarRef.current) return;
      event.preventDefault();
      setSidebarOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOverlay, open, drawerModalId, setSidebarOpen]);

  const handleSkip = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const target = mainRef.current;
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };

  return (
    <AppShellContext
      value={{
        isOverlay,
        isSidebarOpen: open,
        setSidebarOpen,
        drawerId,
        toggleLabel: sidebarToggleLabel,
      }}
    >
      <div
        ref={shellRef}
        className="vps-app-shell"
        dir={direction === "rtl" ? "rtl" : undefined}
        data-sidebar-mode={isOverlay ? "overlay" : "docked"}
        data-sidebar-open={open ? "true" : undefined}
        data-mobile={isMobile || undefined}
      >
        <a
          href={`#${mainId}`}
          className="vps-app-shell__skip"
          onClick={handleSkip}
          inert={open ? true : undefined}
        >
          {skipLabel}
        </a>

        {isOverlay && open ? (
          <div
            className="vps-app-shell__drawer-overlay"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
        ) : null}

        <ModalContext.Provider value={drawerModalId}>
          <div
            ref={sidebarRef}
            id={isOverlay ? drawerId : undefined}
            role={isOverlay && open ? "dialog" : undefined}
            aria-modal={isOverlay && open ? true : undefined}
            aria-label={isOverlay && open ? sidebarDrawerLabel : undefined}
            aria-hidden={isOverlay && !open ? true : undefined}
            inert={isOverlay && !open ? true : undefined}
            tabIndex={isOverlay && open ? focusableByScript : undefined}
            className="vps-app-shell__sidebar"
          >
            <FocusScope contain={isOverlay && open} restoreFocus={false}>
              {isOverlay && open ? (
                <div className="vps-app-shell__drawer-close">
                  <IconButton
                    icon={X}
                    label="Close navigation"
                    shortcut="Esc"
                    onPress={() => setSidebarOpen(false)}
                    variant="ghost"
                    size="sm"
                  />
                </div>
              ) : null}
              <div className="vps-app-shell__sidebar-host">{sidebar}</div>
            </FocusScope>
          </div>
        </ModalContext.Provider>

        <div className="vps-app-shell__content-wrap" inert={open ? true : undefined}>
          <div className="vps-app-shell__panel">
            {header ? <div className="vps-app-shell__header">{header}</div> : null}
            <main
              ref={mainRef}
              id={mainId}
              className="vps-app-shell__main"
              aria-label={mainLabel}
              tabIndex={focusableByScript}
            >
              {children}
            </main>
          </div>
        </div>

        {isMobile ? (
          <div className="vps-app-shell__mobile-bar" inert={open ? true : undefined}>
            {mobileBar}
          </div>
        ) : null}
      </div>
    </AppShellContext>
  );
}
