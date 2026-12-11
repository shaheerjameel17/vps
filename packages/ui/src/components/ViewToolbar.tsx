// View toolbar (Linear ENG-006 §14.5, §15.3, §16.8, §19.4, §19.7; ADR-013; PLT-35, PLT-51).
// Holds circle icon buttons on the inline-end of the PageHeader tab bar: filter, display
// options, insights, and panel toggle. No boxed Filter button and no segmented layout
// switcher appear in the view header (PLT-35).
//
// At narrow container widths (below size.overlay.dialog-sm, 400 px), the secondary toggles
// (insights and panel toggle) collapse into a "More view options" overflow menu so the
// toolbar never overflows while filter and display options stay one click away.
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ToggleButton } from "react-aria-components";
import {
  ChartColumn,
  Ellipsis,
  Icon,
  ListFilter,
  PanelRight,
  type IconSize,
} from "../icons";
import { sizeOverlayDialogSm } from "../tokens/generated/numbers";
import type { Key } from "../types";
import { IconButton, type ButtonSize } from "./Button";
import { DisplayOptions, type DisplayOptionsProps } from "./DisplayOptions";
import { MenuItem, MenuTrigger } from "./Menu";
import { OpenTooltipsContext } from "./OpenTooltips";
import { PopoverTrigger } from "./Popover";
import { Tooltip } from "./Tooltip";

/** Container inline-size threshold (400 px, `size.overlay.dialog-sm`) below which secondary toggles collapse. */
export const viewToolbarCollapseWidth = sizeOverlayDialogSm;

export type ViewToolbarCollapseMode = "auto" | "never" | "always";

const iconSizeFor: Record<ButtonSize, IconSize> = { sm: "sm", md: "md", lg: "md" };

export interface ViewToolbarProps {
  /** Accessible name of the toolbar (`role="toolbar"`). */
  label?: string;
  /** Size of the circle icon buttons. Defaults to `"sm"` to match PageHeader's tab bar. */
  size?: ButtonSize;
  /**
   * Controls narrow-width collapsing of secondary toggles (insights, panel toggle):
   * - `"auto"` (default): collapses into an overflow menu below `size.overlay.dialog-sm` (400 px).
   * - `"never"`: always keeps every button inline.
   * - `"always"`: always collapses secondary toggles into the overflow menu.
   */
  collapseMode?: ViewToolbarCollapseMode;

  /** Items for the filter menu (`MenuItem`, `MenuSection`, `SubmenuItem`, `MenuSeparator`). */
  filterMenu?: ReactNode;
  /** Hears the chosen key from `filterMenu` (§19.7). */
  onFilterAction?: (key: Key) => void;
  /** Custom popover content for the filter button (used when `filterMenu` is omitted). */
  filterContent?: ReactNode;
  /** Runs when the filter button is pressed without `filterMenu` or `filterContent`. */
  onFilterPress?: () => void;
  /** Controlled open state of the filter menu or popover (§19.7). */
  isFilterOpen?: boolean;
  defaultFilterOpen?: boolean;
  onFilterOpenChange?: (isOpen: boolean) => void;
  /** Accessible name and tooltip of the filter button. */
  filterLabel?: string;
  /** Optional shortcut shown in the filter button's hover tooltip. */
  filterShortcut?: string;
  /** Signals that one or more filters are active (non-colour border + fill cue). */
  isFilterActive?: boolean;

  /** Props for the built-in `DisplayOptions` popover trigger. */
  displayOptions?: Omit<DisplayOptionsProps, "triggerSize">;
  /** Optional custom Display options node when the caller renders `DisplayOptions` itself. */
  displayOptionsSlot?: ReactNode;

  /** Controlled pressed state of the Insights toggle (§19.7). */
  isInsightsSelected?: boolean;
  defaultInsightsSelected?: boolean;
  onInsightsChange?: (isSelected: boolean) => void;
  insightsLabel?: string;
  insightsShortcut?: string;
  insightsControlsId?: string;

  /** Controlled pressed state of the Side panel toggle (§19.7). */
  isPanelSelected?: boolean;
  defaultPanelSelected?: boolean;
  onPanelChange?: (isSelected: boolean) => void;
  panelLabel?: string;
  panelShortcut?: string;
  panelControlsId?: string;

  /** Accessible name and tooltip of the narrow-width overflow menu button. */
  overflowLabel?: string;
}

export function ViewToolbar({
  label = "View options",
  size = "sm",
  collapseMode = "auto",
  filterMenu,
  onFilterAction,
  filterContent,
  onFilterPress,
  isFilterOpen,
  defaultFilterOpen,
  onFilterOpenChange,
  filterLabel = "Filter",
  filterShortcut,
  isFilterActive = false,
  displayOptions,
  displayOptionsSlot,
  isInsightsSelected,
  defaultInsightsSelected,
  onInsightsChange,
  insightsLabel = "Insights",
  insightsShortcut,
  insightsControlsId,
  isPanelSelected,
  defaultPanelSelected,
  onPanelChange,
  panelLabel = "Side panel",
  panelShortcut,
  panelControlsId,
  overflowLabel = "More view options",
}: ViewToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const tooltipsOpen = useContext(OpenTooltipsContext);

  const showFilter =
    filterMenu !== undefined ||
    filterContent !== undefined ||
    onFilterPress !== undefined;
  const showDisplay = displayOptions !== undefined || displayOptionsSlot !== undefined;
  const showInsights =
    isInsightsSelected !== undefined ||
    defaultInsightsSelected !== undefined ||
    onInsightsChange !== undefined;
  const showPanel =
    isPanelSelected !== undefined ||
    defaultPanelSelected !== undefined ||
    onPanelChange !== undefined;

  const [uncontrolledInsights, setUncontrolledInsights] = useState(
    defaultInsightsSelected ?? false,
  );
  const insightsSelected = isInsightsSelected ?? uncontrolledInsights;
  const handleInsightsChange = (next: boolean) => {
    if (isInsightsSelected === undefined) setUncontrolledInsights(next);
    onInsightsChange?.(next);
  };

  const [uncontrolledPanel, setUncontrolledPanel] = useState(
    defaultPanelSelected ?? false,
  );
  const panelSelected = isPanelSelected ?? uncontrolledPanel;
  const handlePanelChange = (next: boolean) => {
    if (isPanelSelected === undefined) setUncontrolledPanel(next);
    onPanelChange?.(next);
  };

  useEffect(() => {
    if (collapseMode !== "auto") return;
    const node = toolbarRef.current?.parentElement ?? toolbarRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = (width: number) => {
      if (width > 0) setNarrow(width < viewToolbarCollapseWidth);
    };
    measure(node.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        measure(entry.contentRect.width);
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [collapseMode]);

  const isCollapsed =
    collapseMode === "always" ? true : collapseMode === "never" ? false : narrow;
  const hasSecondary = showInsights || showPanel;
  const iconSize = iconSizeFor[size];

  const filterButton = (
    <IconButton
      icon={ListFilter}
      label={filterLabel}
      shortcut={filterShortcut}
      variant="secondary"
      size={size}
      onPress={
        filterMenu === undefined && filterContent === undefined
          ? onFilterPress
          : undefined
      }
    />
  );

  const overflowSelected = new Set<string>();
  if (showInsights && insightsSelected) overflowSelected.add("insights");
  if (showPanel && panelSelected) overflowSelected.add("panel");

  const handleOverflowSelection = (keys: Set<string>) => {
    if (showInsights) {
      const nextInsights = keys.has("insights");
      if (nextInsights !== insightsSelected) handleInsightsChange(nextInsights);
    }
    if (showPanel) {
      const nextPanel = keys.has("panel");
      if (nextPanel !== panelSelected) handlePanelChange(nextPanel);
    }
  };

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label={label}
      className="vps-view-toolbar"
      data-collapsed={isCollapsed && hasSecondary ? "" : undefined}
    >
      {showFilter ? (
        <span
          className="vps-view-toolbar__item"
          data-active={isFilterActive ? "" : undefined}
        >
          {filterMenu !== undefined ? (
            <MenuTrigger
              aria-label={filterLabel}
              placement="bottom end"
              isOpen={isFilterOpen}
              defaultOpen={defaultFilterOpen}
              onOpenChange={onFilterOpenChange}
              onAction={onFilterAction}
              trigger={filterButton}
            >
              {filterMenu}
            </MenuTrigger>
          ) : filterContent !== undefined ? (
            <PopoverTrigger
              label={filterLabel}
              placement="bottom end"
              isOpen={isFilterOpen}
              defaultOpen={defaultFilterOpen}
              onOpenChange={onFilterOpenChange}
              trigger={filterButton}
            >
              {filterContent}
            </PopoverTrigger>
          ) : (
            filterButton
          )}
        </span>
      ) : null}

      {showDisplay ? (
        <span className="vps-view-toolbar__item">
          {displayOptions !== undefined ? (
            <DisplayOptions {...displayOptions} triggerSize={size} />
          ) : (
            displayOptionsSlot
          )}
        </span>
      ) : null}

      {hasSecondary && !isCollapsed ? (
        <>
          {showInsights ? (
            <Tooltip
              label={insightsLabel}
              shortcut={insightsShortcut}
              isOpen={tooltipsOpen}
            >
              <ToggleButton
                className="vps-button vps-view-toolbar__toggle"
                aria-label={insightsLabel}
                aria-controls={insightsControlsId}
                isSelected={insightsSelected}
                onChange={handleInsightsChange}
                data-variant="secondary"
                data-size={size}
                data-shape="circle"
              >
                <Icon icon={ChartColumn} size={iconSize} color="inherit" />
              </ToggleButton>
            </Tooltip>
          ) : null}

          {showPanel ? (
            <Tooltip label={panelLabel} shortcut={panelShortcut} isOpen={tooltipsOpen}>
              <ToggleButton
                className="vps-button vps-view-toolbar__toggle"
                aria-label={panelLabel}
                aria-controls={panelControlsId}
                isSelected={panelSelected}
                onChange={handlePanelChange}
                data-variant="secondary"
                data-size={size}
                data-shape="circle"
              >
                <Icon icon={PanelRight} size={iconSize} color="inherit" />
              </ToggleButton>
            </Tooltip>
          ) : null}
        </>
      ) : null}

      {hasSecondary && isCollapsed ? (
        <MenuTrigger
          aria-label={overflowLabel}
          placement="bottom end"
          selectionMode="multiple"
          selectedKeys={overflowSelected}
          onSelectionChange={handleOverflowSelection}
          trigger={
            <IconButton
              icon={Ellipsis}
              label={overflowLabel}
              variant="secondary"
              size={size}
            />
          }
        >
          {showInsights ? (
            <MenuItem id="insights" icon={ChartColumn} shortcut={insightsShortcut}>
              {insightsLabel}
            </MenuItem>
          ) : null}
          {showPanel ? (
            <MenuItem id="panel" icon={PanelRight} shortcut={panelShortcut}>
              {panelLabel}
            </MenuItem>
          ) : null}
        </MenuTrigger>
      ) : null}
    </div>
  );
}
