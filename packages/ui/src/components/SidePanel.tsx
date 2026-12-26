// Side panel and Panel toggle (Linear ENG-006 §5, §6, §14.2, §14.5, §16 item 6; PRD-008 §4;
// ADR-013; PLT-76). The panel is a complementary landmark that holds a stack of Panel
// sections and scrolls on its own. The toggle is an icon button, usually in the tab bar, away
// from the panel, so a provider holds the open state and the id that wires aria-controls.
// A closed panel stays in the page, so aria-controls always points at it, but it is inert
// and hidden: it takes no focus and no screen reader reaches it. PRD-008 names no shortcut
// for the toggle, so none is shown.
import {
  createContext,
  useContext,
  useId,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import { PanelRight } from "../icons";
import { IconButton, type ButtonSize, type ButtonVariant } from "./Button";
import { useControlledState } from "./internal/useControlledState";
import { PanelStack } from "./PanelSection";
import type { Placement } from "../types";

interface SidePanelState {
  isOpen: boolean;
  toggle: () => void;
  panelId: string;
}

const SidePanelContext = createContext<SidePanelState | null>(null);

function useSidePanel(part: string): SidePanelState {
  const state = useContext(SidePanelContext);
  if (!state) throw new Error(`${part} must be inside a SidePanelProvider`);
  return state;
}

export interface SidePanelProviderProps {
  /** Controlled: whether the panel is shown. */
  isOpen?: boolean;
  /** Uncontrolled: whether the panel starts shown. It does, unless this is false. */
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

/** Joins a `PanelToggle` to its `SidePanel`, wherever each of them is on the screen. */
export function SidePanelProvider({
  isOpen,
  defaultOpen = true,
  onOpenChange,
  children,
}: PropsWithChildren<SidePanelProviderProps>) {
  const [open, setOpen] = useControlledState(isOpen, defaultOpen, onOpenChange);
  const panelId = useId();
  const toggle = () => {
    setOpen(!open);
  };
  return (
    <SidePanelContext value={{ isOpen: open, toggle, panelId }}>
      {children}
    </SidePanelContext>
  );
}

export interface SidePanelProps {
  /** Names the landmark: "Task details". Required. */
  "aria-label": string;
  /** `PanelSection`s, in order. */
  children: ReactNode;
}

export interface SidePanelSurfaceProps {
  id?: string;
  className?: string;
  innerClassName?: string;
  "aria-label": string;
  isOpen: boolean;
  children: ReactNode;
}

/**
 * Shared internal `<aside>` surface used by both `SidePanel` and `ObjectPage` so there is
 * exactly one panel implementation (ENG-006 §20.3, PLT-110 A-20).
 */
export function SidePanelSurface({
  id,
  className,
  innerClassName = "vps-side-panel__scroll",
  "aria-label": ariaLabel,
  isOpen,
  children,
}: SidePanelSurfaceProps) {
  return (
    <aside
      id={id}
      className={className ? `vps-side-panel ${className}` : "vps-side-panel"}
      aria-label={ariaLabel}
      data-open={isOpen ? "" : undefined}
      inert={!isOpen}
    >
      <div className={innerClassName}>{children}</div>
    </aside>
  );
}

/**
 * The panel: an `aside` as wide as `size.panel.properties`, as tall as its parent, scrolling
 * on its own. Showing and hiding it changes its width and opacity within `motion.fast`; with
 * reduced motion only its opacity changes.
 */
export function SidePanel({ children, "aria-label": ariaLabel }: SidePanelProps) {
  const { isOpen, panelId } = useSidePanel("SidePanel");
  return (
    <SidePanelSurface id={panelId} aria-label={ariaLabel} isOpen={isOpen}>
      <PanelStack>{children}</PanelStack>
    </SidePanelSurface>
  );
}

export interface PanelToggleProps {
  /** The button's name and tooltip. It stays the same open or closed; aria-expanded says which. */
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  tooltipPlacement?: Placement;
  /** Optional shortcut shown in the button's hover tooltip. */
  shortcut?: string;
  /**
   * Optional controlled open state for callers (such as `ViewToolbar`) that manage panel state
   * outside a `SidePanelProvider`. When omitted, reads from the enclosing `SidePanelProvider`.
   */
  isOpen?: boolean;
  /** Called when the toggle is pressed in standalone mode (paired with `isOpen`). */
  onOpenChange?: (isOpen: boolean) => void;
  /** Id of the controlled panel landmark in standalone mode (defaults to provider's id). */
  "aria-controls"?: string;
}

/**
 * The icon button that shows and hides the panel (§14.5: a circle in the tab bar). While the
 * panel is open it has a neutral fill and no visible outline (§22.1).
 */
export function PanelToggle({
  label = "Side panel",
  variant = "secondary",
  size = "md",
  tooltipPlacement,
  shortcut,
  isOpen: controlledOpen,
  onOpenChange,
  "aria-controls": ariaControls,
}: PanelToggleProps) {
  const context = useContext(SidePanelContext);
  const isStandalone = controlledOpen !== undefined || onOpenChange !== undefined;
  if (!isStandalone && !context) {
    throw new Error("PanelToggle must be inside a SidePanelProvider");
  }
  const expanded = isStandalone ? (controlledOpen ?? false) : (context?.isOpen ?? false);
  const controls = ariaControls ?? context?.panelId;
  const handlePress = isStandalone
    ? () => onOpenChange?.(!expanded)
    : () => context?.toggle();
  return (
    <IconButton
      icon={PanelRight}
      label={label}
      shortcut={shortcut}
      variant={variant}
      size={size}
      tooltipPlacement={tooltipPlacement}
      data-panel-toggle=""
      aria-expanded={expanded}
      aria-controls={controls}
      onPress={handlePress}
    />
  );
}
