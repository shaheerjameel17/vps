// Page header (Linear ENG-006 §13.4, §14.4, §14.5, §15.3, §16, §19.2, §19.7; ADR-013; PLT-50).
// Two bars running edge to edge at the top of the inset content panel:
//   1. A 44 px top bar with a bottom hairline: optional collapsed-sidebar toggle (when inside a
//      narrow AppShell), breadcrumb nav (with aria-current="page" on the last item), favourite
//      toggle button (with aria-pressed), "…" overflow menu, and inline-end actions.
//   2. An optional pill tab bar (Comfortable 44, Compact 32, no hairline) holding Tabs on the
//      inline start and view controls (circle icon buttons) on the inline end.
// Both bars pad space.20 at inline-start and space.8 at inline-end (§15.3).
import { useContext, useState, type ReactNode } from "react";
import { ToggleButton } from "react-aria-components";
import { Ellipsis, Icon, Star } from "../icons";
import type { Key } from "../types";
import { AppShellSidebarToggle } from "./AppShell";
import { Breadcrumb, type BreadcrumbItem } from "./Breadcrumb";
import { IconButton } from "./Button";
import { MenuTrigger } from "./Menu";
import { OpenTooltipsContext } from "./OpenTooltips";
import { Tabs, type TabItem } from "./Tabs";
import { Tooltip } from "./Tooltip";

export type PageHeaderBreadcrumbItem = BreadcrumbItem;

export interface PageHeaderProps {
  /** Ancestors first, the current page last. Rendered as a labelled breadcrumb `nav`. */
  breadcrumb: readonly PageHeaderBreadcrumbItem[];
  /** Accessible name of the breadcrumb `nav` landmark. */
  breadcrumbLabel?: string;
  /** Controlled favourite state. Providing this, `defaultFavourite`, or `onFavouriteChange` shows the star toggle. */
  isFavourite?: boolean;
  /** Uncontrolled initial favourite state. */
  defaultFavourite?: boolean;
  /** Called when the favourite toggle is pressed. */
  onFavouriteChange?: (isFavourite: boolean) => void;
  /** Accessible name and tooltip of the favourite toggle. */
  favouriteLabel?: string;
  /** Optional shortcut shown in the favourite toggle's tooltip. */
  favouriteShortcut?: string;
  /** Items for the "…" overflow menu (`MenuItem`, `MenuSection`, `SubmenuItem`, `MenuSeparator`). */
  menu?: ReactNode;
  /** Accessible name and tooltip of the "…" menu button, and name of the menu. */
  menuLabel?: string;
  /** Hears the key of the chosen item in the "…" menu. */
  onMenuAction?: (key: Key) => void;
  /** Inline-end actions in the top bar: circle icon buttons and at most one primary Button (§16). */
  actions?: ReactNode;
  /** Pill tabs in the second bar below the top bar (no hairline, §15.3). */
  tabs?: readonly TabItem[];
  /** Controlled key of the selected tab. */
  selectedTabKey?: Key;
  /** Uncontrolled initial key of the selected tab. */
  defaultSelectedTabKey?: Key;
  /** Hears the key of the newly selected tab. */
  onTabSelectionChange?: (key: Key) => void;
  /** Accessible name of the tab list. */
  tabsLabel?: string;
  /** Inline-end controls in the tab bar: filter, display options, insights, PanelToggle (§14.5). */
  tabBarActions?: ReactNode;
}

export function PageHeader({
  breadcrumb,
  breadcrumbLabel = "Breadcrumb",
  isFavourite,
  defaultFavourite,
  onFavouriteChange,
  favouriteLabel = "Favourite",
  favouriteShortcut,
  menu,
  menuLabel = "More actions",
  onMenuAction,
  actions,
  tabs,
  selectedTabKey,
  defaultSelectedTabKey,
  onTabSelectionChange,
  tabsLabel = "Page sections",
  tabBarActions,
}: PageHeaderProps) {
  const showFavourite =
    isFavourite !== undefined ||
    defaultFavourite !== undefined ||
    onFavouriteChange !== undefined;
  const [uncontrolledFavourite, setUncontrolledFavourite] = useState(
    defaultFavourite ?? false,
  );
  const favourite = isFavourite ?? uncontrolledFavourite;
  const tooltipsOpen = useContext(OpenTooltipsContext);

  const handleFavouriteChange = (next: boolean) => {
    if (isFavourite === undefined) setUncontrolledFavourite(next);
    onFavouriteChange?.(next);
  };

  const hasTabs = (tabs?.length ?? 0) > 0;
  const showTabBar = hasTabs || tabBarActions !== undefined;

  return (
    <header className="vps-page-header">
      <div className="vps-page-header__top">
        <div className="vps-page-header__lead">
          <AppShellSidebarToggle />
          <Breadcrumb
            items={breadcrumb}
            label={breadcrumbLabel}
            className="vps-page-header__breadcrumb"
          />

          {showFavourite ? (
            <Tooltip
              label={favouriteLabel}
              shortcut={favouriteShortcut}
              isOpen={tooltipsOpen}
            >
              <ToggleButton
                className="vps-button vps-page-header__favourite"
                aria-label={favouriteLabel}
                isSelected={favourite}
                onChange={handleFavouriteChange}
                data-variant="ghost"
                data-size="sm"
                data-shape="circle"
              >
                <Icon icon={Star} size="sm" color="inherit" />
              </ToggleButton>
            </Tooltip>
          ) : null}

          {menu ? (
            <MenuTrigger
              aria-label={menuLabel}
              onAction={onMenuAction}
              placement="bottom start"
              trigger={
                <IconButton icon={Ellipsis} label={menuLabel} variant="ghost" size="sm" />
              }
            >
              {menu}
            </MenuTrigger>
          ) : null}
        </div>

        {actions ? <div className="vps-page-header__actions">{actions}</div> : null}
      </div>

      {showTabBar ? (
        <div className="vps-page-header__tabbar">
          <div className="vps-page-header__tabs">
            {hasTabs && tabs ? (
              <Tabs
                aria-label={tabsLabel}
                tabs={tabs}
                selectedKey={selectedTabKey}
                defaultSelectedKey={defaultSelectedTabKey}
                onSelectionChange={onTabSelectionChange}
              />
            ) : null}
          </div>
          {tabBarActions ? (
            <div className="vps-page-header__tab-actions">{tabBarActions}</div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
