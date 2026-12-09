// Pill tabs (Linear ENG-006 §6, §13.4, §14.1, §16; PLT-34, PLT-64). The only tab style:
// small outlined pills in a row, the selected one on a neutral fill. There is no underline
// style. Built on React Aria Components (ADR-013): role="tablist", tab and tabpanel wired
// by id, a roving tab stop, Arrow keys, Home and End are React Aria's.
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Tab,
  TabList,
  TabPanel,
  Tabs,
  type Key,
  type TabsProps as AriaTabsProps,
} from "react-aria-components";
import { Icon } from "../icons";
import "./PillTabs.css";

export interface PillTabItem {
  /** Identifies the tab in the selection. */
  id: string;
  /** The tab's text. */
  label: string;
  /** An optional 16 px icon before the label. */
  icon?: LucideIcon;
  /** An optional count after the label, in muted text: the number of issues, say. */
  count?: number;
  /** What shows below the tabs while this tab is selected. Leave it out when the page swaps its own content: the tab then has a hidden, empty panel. */
  panel?: ReactNode;
  isDisabled?: boolean;
}

export interface PillTabsProps extends Pick<
  AriaTabsProps,
  "orientation" | "keyboardActivation" | "isDisabled"
> {
  /** Names the tab list for assistive technology: "Project". */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Two or more tabs, in order. */
  tabs: readonly PillTabItem[];
  /** The id of the selected tab, for controlled tabs. */
  selectedKey?: string;
  defaultSelectedKey?: string;
  onSelectionChange?: (id: string) => void;
}

const asId = (key: Key) => String(key);

export function PillTabs({
  tabs,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  ...behaviour
}: PillTabsProps) {
  return (
    <Tabs
      {...behaviour}
      className="vps-pill-tabs"
      selectedKey={selectedKey}
      defaultSelectedKey={defaultSelectedKey}
      onSelectionChange={(key) => onSelectionChange?.(asId(key))}
    >
      <TabList
        className="vps-pill-tabs__list"
        items={tabs}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
      >
        {(tab) => (
          <Tab
            id={tab.id}
            isDisabled={tab.isDisabled}
            className="vps-pill-tab"
            data-has-icon={tab.icon ? "" : undefined}
          >
            {tab.icon ? (
              <span className="vps-pill-tab__icon">
                <Icon icon={tab.icon} size="md" color="inherit" />
              </span>
            ) : null}
            <span className="vps-pill-tab__label">{tab.label}</span>
            {tab.count === undefined ? null : (
              <span className="vps-pill-tab__count">{tab.count}</span>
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
          className="vps-pill-tabs__panel"
          data-empty={tab.panel === undefined ? "" : undefined}
        >
          {tab.panel}
        </TabPanel>
      ))}
    </Tabs>
  );
}
