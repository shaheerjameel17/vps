// Components / Tabs (PLT-64, PLT-34, PLT-84). The only tab style.
import { Calendar, ChartColumn, Inbox, ListTodo, Tabs, type TabItem } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";

export const pageTabs: readonly TabItem[] = [
  { id: "overview", label: "Overview", panel: "The summary of the project." },
  { id: "activity", label: "Activity", panel: "What changed, newest first." },
  { id: "issues", label: "Issues", count: 12, panel: "The open issues." },
  { id: "archive", label: "Archive", isDisabled: true, panel: "Closed work." },
];

export const iconTabs: readonly TabItem[] = [
  { id: "inbox", label: "Inbox", icon: Inbox, count: 3, panel: "Unread items." },
  { id: "tasks", label: "My tasks", icon: ListTodo, count: 8, panel: "Assigned to you." },
  { id: "planner", label: "Planner", icon: Calendar, panel: "Your weeks." },
  {
    id: "insights",
    label: "Insights",
    icon: ChartColumn,
    panel: "How the work is going.",
  },
];

export const manyTabs: readonly TabItem[] = [
  "Overview",
  "Activity",
  "Issues",
  "Deliverables",
  "Change orders",
  "Timesheets",
  "Staffing",
  "Planner",
  "Budget",
  "Documents",
].map((label) => ({ id: label.toLowerCase(), label, panel: `${label} content.` }));

export const stateRows = [
  "unselected",
  "selected",
  "unselected, icon and count",
  "selected, icon and count",
] as const;

export const tabStates = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
  "disabled",
] as const;

/** The first tab is the specimen; the second is there so the first can be unselected. */
function cell(name: string, state: MatrixState) {
  const rich = name.includes("icon");
  const selected = name.startsWith("selected");
  return (
    <Tabs
      aria-label={`States: ${name}`}
      selectedKey={selected && state !== "disabled" ? "specimen" : "other"}
      tabs={[
        {
          id: "specimen",
          label: "Issues",
          icon: rich ? ListTodo : undefined,
          count: rich ? 12 : undefined,
          isDisabled: state === "disabled",
        },
        { id: "other", label: "Activity" },
      ]}
    />
  );
}

export function TabsStateMatrix() {
  return (
    <StateMatrix
      label="Tab states"
      rows={stateRows}
      rowHeading="Tab"
      states={tabStates}
      target='[role="tab"]'
      render={cell}
    />
  );
}

export function TabsPage() {
  return (
    <UsagePage
      title="Tabs"
      summary="The only tab style: small quiet pills in a row, the selected one on a stronger neutral fill. They sit in the page header's tab bar, never under the title. There is no underline style."
      links="Linear ENG-006 §6, §8, §13.4, §14.1, §14.5, §16 item 7 · ADR-013 · PLT-34 (all tab bars use pills) · PLT-64"
      purposeNote="Use tabs to switch between views of the same page or panel: Overview, Activity, Issues. Use a segmented control for a setting, and a menu for actions."
      purpose={
        <Tabs aria-label="Project" tabs={pageTabs} defaultSelectedKey="overview" />
      }
      anatomy={[
        [
          "Tab",
          "A pill at size.control.sm on bg.subtle with a border.subtle hairline. An optional 16 px icon, the label, and an optional count in muted text.",
        ],
        [
          "Selected",
          "A neutral bg.pressed fill with primary text and no visible outline (§22.1). The accent is not used (§13.3).",
        ],
        [
          "List",
          "A row of tabs, 4 px apart. When they do not fit, the row scrolls sideways.",
        ],
        [
          "Panel",
          "The content of the selected tab, below the list. It is optional when the page swaps its own content.",
        ],
      ]}
      variantsNote="Text only with a count, with icons and counts, and a long row that scrolls. A disabled tab is skipped by the arrow keys."
      variants={
        <>
          <SpecimenRow label="text and count">
            <Tabs aria-label="Project" tabs={pageTabs} defaultSelectedKey="issues" />
          </SpecimenRow>
          <SpecimenRow label="icon and count">
            <Tabs aria-label="My work" tabs={iconTabs} defaultSelectedKey="inbox" />
          </SpecimenRow>
        </>
      }
      statesNote="Unselected and selected, with and without an icon and a count, in default, hover, pressed, focus-visible and disabled. Focus is a ring drawn inside the pill, because the scrolling list clips anything outside it."
      states={<TabsStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the selected tab; the next Tab moves into the panel."],
        [
          "Arrow Right, Arrow Left",
          "Move to the next and previous tab, and select it. Disabled tabs are skipped.",
        ],
        ["Home, End", "Move to the first and last tab, and select it."],
        ["Arrow Down, Arrow Up", "Do the same in a vertical list."],
      ]}
      accessibility={[
        "The list is role tablist, each tab is role tab with aria-selected, and the panel is role tabpanel; each tab and its panel name each other.",
        "Only the selected tab is in the tab order (roving tab stop); the arrow keys reach the others.",
        "The selected tab has aria-selected, a fill and primary text, with no visible outline: the accepted exception of §22.1. The outline returns with prefers-contrast: more and in forced colours.",
        "A count is part of the tab's name, so a screen reader hears Issues 12.",
        "Text meets 4.5:1 and the focus ring 3:1, in both themes.",
        "Tabs are at least 44 px tall on touch screens.",
      ]}
      doItems={[
        "Keep labels to one or two words, in sentence case.",
        "Use an icon on every tab or on none.",
        "Put the tabs in the page header's tab bar.",
      ]}
      dontItems={[
        "Build an underline tab bar: pills are the only style (PLT-34).",
        "Use more tabs than fit in one row without a good reason; a long row scrolls and hides tabs.",
        "Use tabs to run an action; use a button or a menu.",
      ]}
      stylesheets={[stylesheetOf("Tabs")]}
    />
  );
}
