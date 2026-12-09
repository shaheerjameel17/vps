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
  useState,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import { PanelRight } from "../icons";
import { IconButton, type ButtonSize, type ButtonVariant } from "./Button";
import { PanelStack } from "./PanelSection";
import "./SidePanel.css";
import type { TooltipPlacement } from "./Tooltip";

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
  const [openByDefault, setOpenByDefault] = useState(defaultOpen);
  const open = isOpen ?? openByDefault;
  const panelId = useId();
  const toggle = () => {
    if (isOpen === undefined) setOpenByDefault(!open);
    onOpenChange?.(!open);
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

/**
 * The panel: an `aside` as wide as `size.panel.properties`, as tall as its parent, scrolling
 * on its own. Showing and hiding it changes its width and opacity within `motion.fast`; with
 * reduced motion only its opacity changes.
 */
export function SidePanel({ children, "aria-label": ariaLabel }: SidePanelProps) {
  const { isOpen, panelId } = useSidePanel("SidePanel");
  return (
    <aside
      id={panelId}
      className="vps-side-panel"
      aria-label={ariaLabel}
      data-open={isOpen ? "" : undefined}
      inert={!isOpen}
    >
      <div className="vps-side-panel__scroll">
        <PanelStack>{children}</PanelStack>
      </div>
    </aside>
  );
}

export interface PanelToggleProps {
  /** The button's name and tooltip. It stays the same open or closed; aria-expanded says which. */
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  tooltipPlacement?: TooltipPlacement;
}

/** The icon button that shows and hides the panel (§14.5: an outlined circle in the tab bar). */
export function PanelToggle({
  label = "Side panel",
  variant = "secondary",
  size = "md",
  tooltipPlacement,
}: PanelToggleProps) {
  const { isOpen, toggle, panelId } = useSidePanel("PanelToggle");
  return (
    <IconButton
      icon={PanelRight}
      label={label}
      variant={variant}
      size={size}
      tooltipPlacement={tooltipPlacement}
      aria-expanded={isOpen}
      aria-controls={panelId}
      onPress={toggle}
    />
  );
}
