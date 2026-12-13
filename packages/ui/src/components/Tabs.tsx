// Tabs (Linear ENG-006 §6, §13.4, §14.1, §16, §19.1; PLT-34, PLT-64, PLT-84). The only tab
// style: small outlined pills in a row, the selected one on a neutral fill. There is no
// underline style, so the component is plain Tabs. Built on React Aria Components (ADR-013):
// role="tablist", tab and tabpanel wired by id, a roving tab stop, Arrow keys, Home and End
// are React Aria's.
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import { Tab, TabList, TabPanel, Tabs as AriaTabs } from "react-aria-components";
import { Icon } from "../icons";
import type { Key } from "../types";
import { keyOf } from "./selection";

export interface TabItem {
  /** Identifies the tab in the selection. */
  id: Key;
  /** The tab's text. */
  label: string;
  /** An optional 16 px icon before the label. */
  icon?: RegistryIcon;
  /** An optional count after the label, in muted text: the number of issues, say. */
  count?: number;
  /** What shows below the tabs while this tab is selected. Leave it out when the page swaps its own content: the tab then has a hidden, empty panel. */
  panel?: ReactNode;
  isDisabled?: boolean;
}

export interface TabsProps {
  /** A row of tabs, or a column. */
  orientation?: "horizontal" | "vertical";
  /** `automatic` selects a tab as focus reaches it; `manual` waits for Enter or Space. */
  keyboardActivation?: "automatic" | "manual";
  isDisabled?: boolean;
  /** Names the tab list for assistive technology: "Project". */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Two or more tabs, in order. */
  tabs: readonly TabItem[];
  /** The key of the selected tab, for controlled tabs. */
  selectedKey?: Key;
  defaultSelectedKey?: Key;
  /** Hears the key of the tab that is selected. */
  onSelectionChange?: (key: Key) => void;
}

/** Horizontal tab bar built on React Aria Tabs. */
export function Tabs({
  tabs,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  ...behaviour
}: TabsProps) {
  return (
    <AriaTabs
      {...behaviour}
      className="vps-tabs"
      selectedKey={selectedKey}
      defaultSelectedKey={defaultSelectedKey}
      onSelectionChange={(key) => onSelectionChange?.(keyOf(key))}
    >
      <TabList
        className="vps-tabs__list"
        items={tabs}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
      >
        {(tab) => (
          <Tab
            id={tab.id}
            isDisabled={tab.isDisabled}
            className="vps-tab"
            data-has-icon={tab.icon ? "" : undefined}
          >
            {tab.icon ? (
              <span className="vps-tab__icon">
                <Icon icon={tab.icon} size="md" color="inherit" />
              </span>
            ) : null}
            <span className="vps-tab__label">{tab.label}</span>
            {tab.count === undefined ? null : (
              <span className="vps-tab__count">{tab.count}</span>
            )}
          </Tab>
        )}
      </TabList>
      {/* Every tab has a panel, so aria-controls always points at an element. A tab with
          no content gets a hidden, empty one, for the page that swaps its own content. */}
      {tabs.map((tab) => (
        <TabPanel
          key={tab.id}
          id={tab.id}
          className="vps-tabs__panel"
          data-empty={tab.panel === undefined ? "" : undefined}
        >
          {tab.panel}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}
