// Patterns / View toolbar (Linear ENG-006 §14.5, §15.3, §16.8, §19.7; PLT-35, PLT-51).
import {
  Activity,
  Button,
  CircleDot,
  color,
  FolderKanban,
  Link,
  ListTodo,
  MenuItem,
  MenuSection,
  MenuSeparator,
  PageHeader,
  Plus,
  radius,
  size,
  space,
  Tag,
  UserPlus,
  ViewToolbar,
  type Key,
  type PageHeaderBreadcrumbItem,
  type TabItem,
} from "@vps/ui";
import { useState, type ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { hairline } from "./foundation-page";

export const viewToolbarBreadcrumb: readonly PageHeaderBreadcrumbItem[] = [
  { id: "clients", label: "Clients", href: "#/clients" },
  { id: "harbour", label: "Harbour Logistics", href: "#/clients/harbour" },
  { id: "audit", label: "Q4 Platform Audit" },
];

export const viewToolbarTabs: readonly TabItem[] = [
  { id: "overview", label: "Overview", icon: FolderKanban },
  { id: "tasks", label: "Tasks", icon: ListTodo, count: 14 },
  { id: "activity", label: "Activity", icon: Activity },
];

export const sampleFilterMenu = (
  <>
    <MenuSection title="Filter by">
      <MenuItem id="status" icon={CircleDot}>
        Status
      </MenuItem>
      <MenuItem id="assignee" icon={UserPlus}>
        Assignee
      </MenuItem>
      <MenuItem id="label" icon={Tag}>
        Label
      </MenuItem>
    </MenuSection>
    <MenuSeparator />
    <MenuItem id="clear-filters">Clear all filters</MenuItem>
  </>
);

export const sampleGroupingOptions = [
  { id: "status", label: "Status" },
  { id: "priority", label: "Priority" },
  { id: "assignee", label: "Assignee" },
  { id: "none", label: "No grouping" },
] as const;

export const sampleOrderingOptions = [
  { id: "priority", label: "Priority" },
  { id: "due", label: "Due date" },
  { id: "updated", label: "Updated" },
] as const;

export const sampleDisplayProperties = [
  { id: "priority", label: "Priority" },
  { id: "status", label: "Status" },
  { id: "labels", label: "Labels" },
  { id: "due", label: "Due date" },
  { id: "assignee", label: "Assignee" },
] as const;

export function ToolbarFrame({
  children,
  dir,
  narrow = false,
}: {
  children: ReactNode;
  dir?: "ltr" | "rtl";
  narrow?: boolean;
}) {
  return (
    <div
      dir={dir}
      style={{
        width: narrow ? size.panel.properties : "100%",
        maxWidth: "100%",
        background: color.bg.surface,
        border: hairline,
        borderRadius: radius.panel,
        overflow: "hidden",
      }}
    >
      {children}
      <div
        style={{
          padding: space["8"],
          color: color.text.muted,
          background: color.bg.surface,
        }}
      >
        View content starts below the tab bar, inset from the panel edge.
      </div>
    </div>
  );
}

export function LiveViewToolbar({
  collapseMode = "auto",
  onFilterAction,
}: {
  collapseMode?: "auto" | "never" | "always";
  onFilterAction?: (key: Key) => void;
}) {
  const [tab, setTab] = useState<Key>("tasks");
  const [filterActive, setFilterActive] = useState(false);
  const [layout, setLayout] = useState<Key>("list");
  const [grouping, setGrouping] = useState<Key | null>("status");
  const [ordering, setOrdering] = useState<Key | null>("priority");
  const [showEmpty, setShowEmpty] = useState(false);
  const [properties, setProperties] = useState<Set<string>>(
    () => new Set(["priority", "labels", "due", "assignee"]),
  );
  const [insights, setInsights] = useState(false);
  const [panel, setPanel] = useState(true);

  return (
    <PageHeader
      breadcrumb={viewToolbarBreadcrumb}
      tabs={viewToolbarTabs}
      selectedTabKey={tab}
      onTabSelectionChange={setTab}
      actions={
        <Button variant="primary" size="sm" iconStart={Plus}>
          New task
        </Button>
      }
      tabBarActions={
        <ViewToolbar
          collapseMode={collapseMode}
          filterMenu={sampleFilterMenu}
          filterShortcut="F"
          isFilterActive={filterActive}
          onFilterAction={(key) => {
            setFilterActive(key !== "clear-filters");
            onFilterAction?.(key);
          }}
          displayOptions={{
            shortcut: "Shift+V",
            selectedLayoutKey: layout,
            onLayoutSelectionChange: setLayout,
            groupingOptions: sampleGroupingOptions,
            selectedGroupingKey: grouping,
            onGroupingSelectionChange: setGrouping,
            orderingOptions: sampleOrderingOptions,
            selectedOrderingKey: ordering,
            onOrderingSelectionChange: setOrdering,
            toggles: [
              {
                id: "empty-groups",
                label: "Show empty groups",
                isSelected: showEmpty,
                onChange: setShowEmpty,
              },
            ],
            properties: sampleDisplayProperties,
            selectedPropertyKeys: properties,
            onPropertySelectionChange: setProperties,
          }}
          isInsightsSelected={insights}
          onInsightsChange={setInsights}
          isPanelSelected={panel}
          onPanelChange={setPanel}
        />
      }
    />
  );
}

export function ViewToolbarPage() {
  return (
    <UsagePage
      title="View toolbar"
      summary="Circle icon buttons on the inline-end of the PageHeader tab bar: filter, display options, insights, and side panel toggle. Replaces boxed Filter buttons and header layout switchers (ENG-006 §16.8, PLT-35)."
      links="ENG-006 §14.5, §15.3, §16.8, §19.4, §19.7 · ADR-013 · PLT-35 · PLT-51"
      purposeNote="Place ViewToolbar inside PageHeader's tabBarActions slot. Every control is a circle icon button with an accessible name and hover tooltip."
      purpose={
        <ToolbarFrame>
          <LiveViewToolbar />
        </ToolbarFrame>
      }
      anatomy={[
        [
          "Filter button",
          "Circle IconButton (ListFilter) opening a filter Menu or Popover.",
        ],
        [
          "Display options",
          "Circle IconButton (SlidersHorizontal) opening the DisplayOptions popover.",
        ],
        [
          "Insights toggle",
          "Circle ToggleButton (ChartColumn) with aria-pressed for the insights panel.",
        ],
        [
          "Side panel toggle",
          "Circle PanelToggle (PanelRight) with aria-expanded and optional aria-controls.",
        ],
        [
          "Narrow overflow",
          "Ellipsis MenuTrigger holding Insights and Side panel below 400 px.",
        ],
      ]}
      variantsNote="Full inline toolbar on wide containers and collapsed secondary toggles (Insights, Side panel) into a More view options menu below size.overlay.dialog-sm (400 px)."
      variants={
        <>
          <SpecimenRow label="Inline (all controls)">
            <ViewToolbar
              collapseMode="never"
              filterMenu={sampleFilterMenu}
              isFilterActive
              displayOptions={{
                groupingOptions: sampleGroupingOptions,
                defaultSelectedGroupingKey: "status",
              }}
              defaultInsightsSelected
              defaultPanelSelected
            />
          </SpecimenRow>
          <SpecimenRow label="Narrow (collapsed secondary toggles)">
            <ViewToolbar
              collapseMode="always"
              filterMenu={sampleFilterMenu}
              displayOptions={{
                groupingOptions: sampleGroupingOptions,
                defaultSelectedGroupingKey: "status",
              }}
              defaultInsightsSelected={false}
              defaultPanelSelected
            />
          </SpecimenRow>
        </>
      }
      statesNote="Active Insights toggle carries aria-pressed; Side panel renders PanelToggle with aria-expanded and aria-controls. A button that is on, active or open is bg.pressed with primary text and no visible outline: the accepted exception of §22.1. The outline returns with prefers-contrast: more and in forced colours. Logical CSS properties mirror the toolbar automatically in RTL."
      states={
        <SpecimenRow label="Right-to-left (RTL)">
          <ToolbarFrame dir="rtl">
            <PageHeader
              breadcrumb={viewToolbarBreadcrumb}
              breadcrumbLabel="RTL breadcrumb"
              tabs={viewToolbarTabs}
              defaultSelectedTabKey="tasks"
              actions={
                <Button variant="primary" size="sm" iconStart={Link}>
                  Share
                </Button>
              }
              tabBarActions={
                <ViewToolbar
                  collapseMode="never"
                  filterMenu={sampleFilterMenu}
                  displayOptions={{
                    groupingOptions: sampleGroupingOptions,
                    defaultSelectedGroupingKey: "status",
                  }}
                  defaultInsightsSelected={false}
                  defaultPanelSelected
                />
              }
            />
          </ToolbarFrame>
        </SpecimenRow>
      }
      keyboard={[
        [
          "Left / Right",
          "Roves focus between the toolbar's buttons and menu triggers (single Tab stop).",
        ],
        [
          "Tab / Shift+Tab",
          "Enters and leaves the toolbar as a single Tab stop (returns to the last-focused button).",
        ],
        [
          "Enter / Space",
          "Opens Filter or Display options, or toggles Insights and Side panel.",
        ],
        [
          "Escape",
          "Closes an open Filter menu or Display options popover and returns focus to its trigger.",
        ],
      ]}
      accessibility={[
        "The toolbar uses role='toolbar' with an accessible label (default 'View options').",
        "Buttons and menu triggers only: React Aria Toolbar roving captures Left/Right arrow keys, so text inputs and comboboxes do not keep caret movement inside the toolbar and belong outside it (ENG-006 §20.2, §20.3; A-36).",
        "Insights uses React Aria ToggleButton with aria-pressed; Side panel renders PanelToggle with disclosure semantics (aria-expanded and aria-controls).",
        "When collapsed at narrow widths, Insights and Side panel remain toggleable inside the 'More view options' menu.",
      ]}
      doItems={[
        "Place ViewToolbar in PageHeader's tabBarActions slot on list, board, and timeline views.",
        "Use buttons and menu triggers only inside the toolbar (circle icon buttons for filter, display options, insights, and panel toggle).",
        "Place text inputs, search fields, and comboboxes outside the toolbar so Left/Right caret movement stays intact.",
        "Give every toggle controlled state via isInsightsSelected / onInsightsChange and isPanelSelected / onPanelChange.",
      ]}
      dontItems={[
        "Do not place text inputs or comboboxes inside ViewToolbar or the GroupedList bulk bar — Toolbar roving captures Left/Right arrow keys (ENG-006 §20.2; A-36).",
        "Do not put a boxed text Filter button or a segmented List / Board / Timeline switcher in the view header (PLT-35).",
        "Do not show shortcut hints on buttons themselves — pass them via filterShortcut or displayOptions.shortcut so they appear in hover tooltips only.",
        "Do not let the toolbar wrap or overflow at narrow widths — keep collapseMode at its default auto.",
      ]}
      stylesheets={[
        stylesheetOf("ViewToolbar"),
        stylesheetOf("DisplayOptions"),
        stylesheetOf("Button"),
        stylesheetOf("Menu"),
      ]}
    />
  );
}
