// Patterns / List with group bands (Linear ENG-006 §13.4, §14.2, §15.3, §16.1, §16.8,
// §19.5, §19.7; PLT-51, PLT-69).
import {
  Activity,
  Avatar,
  Button,
  CircleDot,
  color,
  DateChip,
  EmptyState,
  FolderKanban,
  GroupBand,
  GroupedList,
  LabelChip,
  ListRow,
  ListTodo,
  PageHeader,
  Plus,
  PriorityIcon,
  radius,
  space,
  TaskStatusIcon,
  Trash2,
  UserPlus,
  ViewToolbar,
  type Key,
  type LabelChipColor,
  type PageHeaderBreadcrumbItem,
  type Priority,
  type TabItem,
  type TaskStatus,
} from "@vps/ui";
import { useState, type ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";
import { day } from "./day";
import { hairline } from "./foundation-page";
import {
  groupingOptions,
  orderingOptions,
  propertyItems,
  subGroupingOptions,
} from "./DisplayOptions";
import { sampleFilterMenu } from "./ViewToolbar";

interface ViewTask {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  label?: { name: string; color: LabelChipColor };
  due?: ReturnType<typeof day>;
  assignee: string;
}

export const viewTasks: readonly ViewTask[] = [
  {
    id: "del-142",
    key: "DEL-142",
    title: "Finalise Q4 migration checklist for Harbour Logistics",
    status: "in_progress",
    priority: "urgent",
    label: { name: "Contract", color: "1" },
    due: day("2026-12-12"),
    assignee: "Grace Hopper",
  },
  {
    id: "del-143",
    key: "DEL-143",
    title: "Reconcile November timesheets against statement of work",
    status: "in_progress",
    priority: "high",
    label: { name: "Billing", color: "7" },
    due: day("2026-12-15"),
    assignee: "Ada Lovelace",
  },
  {
    id: "del-144",
    key: "DEL-144",
    title: "Draft staffing plan for January onboarding wave",
    status: "todo",
    priority: "medium",
    label: { name: "Staffing", color: "3" },
    due: day("2026-12-20"),
    assignee: "Alan Turing",
  },
  {
    id: "del-145",
    key: "DEL-145",
    title: "Confirm holiday calendar exceptions with London team",
    status: "todo",
    priority: "low",
    assignee: "Marie Curie",
  },
  {
    id: "del-146",
    key: "DEL-146",
    title: "Archive signed change order CO-09",
    status: "done",
    priority: "none",
    label: { name: "Signed", color: "2" },
    assignee: "Wei Ming",
  },
];

const statusGroups: readonly { id: TaskStatus; label: string }[] = [
  { id: "in_progress", label: "In progress" },
  { id: "todo", label: "Todo" },
  { id: "done", label: "Done" },
];

export function ListViewFrame({
  children,
  dir,
}: {
  children: ReactNode;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div
      dir={dir}
      style={{
        width: "100%",
        background: color.bg.surface,
        border: hairline,
        borderRadius: radius.panel,
        overflow: "hidden",
      }}
    >
      {children}
    </div>
  );
}

export function LiveGroupedList({
  defaultSelectedKeys,
  defaultCurrentId = "del-142",
  visibleProperties,
  onAction,
  onBulkAction,
}: {
  defaultSelectedKeys?: Set<string>;
  defaultCurrentId?: string | null;
  visibleProperties?: Set<string>;
  onAction?: (key: Key) => void;
  onBulkAction?: (action: string, keys: Set<string>) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(
    () => defaultSelectedKeys ?? new Set(),
  );
  const [currentId, setCurrentId] = useState<string | null>(defaultCurrentId);
  const showProp = (id: string) => !visibleProperties || visibleProperties.has(id);

  return (
    <GroupedList
      aria-label="Project tasks"
      selectionMode="multiple"
      selectedKeys={selected}
      onSelectionChange={setSelected}
      onAction={(key) => {
        setCurrentId(key);
        onAction?.(key);
      }}
      bulkActions={
        <>
          <Button
            variant="secondary"
            size="sm"
            iconStart={CircleDot}
            onPress={() => onBulkAction?.("status", selected)}
          >
            Set status
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconStart={UserPlus}
            onPress={() => onBulkAction?.("assign", selected)}
          >
            Assign
          </Button>
          <Button
            variant="danger"
            size="sm"
            iconStart={Trash2}
            onPress={() => onBulkAction?.("delete", selected)}
          >
            Delete
          </Button>
        </>
      }
      renderEmptyState={() => (
        <EmptyState
          icon={ListTodo}
          title="No tasks match your filters"
          description="Clear a filter or create a new task to get started."
        />
      )}
    >
      {statusGroups.map((group) => {
        const groupTasks = viewTasks.filter((task) => task.status === group.id);
        return (
          <GroupBand
            key={group.id}
            label={group.label}
            count={groupTasks.length}
            glyph={<TaskStatusIcon status={group.id} decorative />}
          >
            {groupTasks.map((task) => (
              <ListRow
                key={task.id}
                id={task.id}
                title={task.title}
                textValue={`${task.key} ${task.title}, ${group.label}, ${task.priority} priority, assigned to ${task.assignee}`}
                isCurrent={currentId === task.id}
                leading={
                  <>
                    {showProp("priority") ? (
                      <PriorityIcon priority={task.priority} decorative />
                    ) : null}
                    <span style={{ color: color.text.muted }}>{task.key}</span>
                    {showProp("status") ? (
                      <TaskStatusIcon status={task.status} decorative />
                    ) : null}
                  </>
                }
                meta={
                  showProp("labels") && task.label ? (
                    <LabelChip color={task.label.color}>{task.label.name}</LabelChip>
                  ) : undefined
                }
                trailing={
                  <>
                    {showProp("due") && task.due ? <DateChip date={task.due} /> : null}
                    {showProp("assignee") ? (
                      <Avatar name={task.assignee} size="sm" decorative />
                    ) : null}
                  </>
                }
              />
            ))}
          </GroupBand>
        );
      })}
    </GroupedList>
  );
}

const combinedBreadcrumb: readonly PageHeaderBreadcrumbItem[] = [
  { id: "clients", label: "Clients", href: "#/clients" },
  { id: "harbour", label: "Harbour Logistics", href: "#/clients/harbour" },
  { id: "audit", label: "Q4 Platform Audit" },
];

const combinedTabs: readonly TabItem[] = [
  { id: "overview", label: "Overview", icon: FolderKanban },
  { id: "tasks", label: "Tasks", icon: ListTodo, count: viewTasks.length },
  { id: "activity", label: "Activity", icon: Activity },
];

/** Combined View story: PageHeader + ViewToolbar + DisplayOptions + GroupedList + bulk bar. */
export function CombinedProjectView({
  onAction,
  onBulkAction,
}: {
  onAction?: (key: Key) => void;
  onBulkAction?: (action: string, keys: Set<string>) => void;
}) {
  const [tab, setTab] = useState<Key>("tasks");
  const [filterActive, setFilterActive] = useState(false);
  const [layout, setLayout] = useState<Key>("list");
  const [grouping, setGrouping] = useState<Key | null>("status");
  const [subGrouping, setSubGrouping] = useState<Key | null>("none");
  const [ordering, setOrdering] = useState<Key | null>("priority");
  const [showEmpty, setShowEmpty] = useState(false);
  const [properties, setProperties] = useState<Set<string>>(
    () => new Set(["priority", "status", "labels", "due", "assignee"]),
  );
  const [insights, setInsights] = useState(false);
  const [panel, setPanel] = useState(false);

  return (
    <ListViewFrame>
      <PageHeader
        breadcrumb={combinedBreadcrumb}
        defaultFavourite={false}
        tabs={combinedTabs}
        selectedTabKey={tab}
        onTabSelectionChange={setTab}
        actions={
          <Button variant="primary" size="sm" iconStart={Plus}>
            New task
          </Button>
        }
        tabBarActions={
          <ViewToolbar
            filterMenu={sampleFilterMenu}
            filterShortcut="F"
            isFilterActive={filterActive}
            onFilterAction={(key) => setFilterActive(key !== "clear-filters")}
            displayOptions={{
              shortcut: "Shift+V",
              selectedLayoutKey: layout,
              onLayoutSelectionChange: setLayout,
              groupingOptions,
              selectedGroupingKey: grouping,
              onGroupingSelectionChange: setGrouping,
              subGroupingOptions,
              selectedSubGroupingKey: subGrouping,
              onSubGroupingSelectionChange: setSubGrouping,
              orderingOptions,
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
              properties: propertyItems,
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
      <div style={{ paddingBlockStart: space["8"] }}>
        <LiveGroupedList
          defaultSelectedKeys={new Set(["del-143"])}
          defaultCurrentId="del-142"
          visibleProperties={properties}
          onAction={onAction}
          onBulkAction={onBulkAction}
        />
      </div>
    </ListViewFrame>
  );
}

export function GroupedListPage() {
  return (
    <UsagePage
      title="List with group bands"
      summary="Assembles collapsible GroupBand headers, ListRows with neutral current highlighting, an inset bulk action bar when rows are checked, arrow-key navigation across bands and rows, and polite live-region selection announcements (ENG-006 §15.3, §16.1, §16.8)."
      links="ENG-006 §13.4, §14.2, §15.3, §16.1, §16.8, §19.5, §19.7 · ADR-013 · PLT-51 · PLT-69"
      purposeNote="Checking rows reveals the inset bulk action bar (count, actions, Clear). Current row (DEL-142) stays neutral (bg.pressed, no visible outline and no accent bar) and independent of checked selection."
      purpose={
        <ListViewFrame>
          <LiveGroupedList
            defaultSelectedKeys={new Set(["del-143", "del-144"])}
            defaultCurrentId="del-142"
          />
        </ListViewFrame>
      }
      anatomy={[
        [
          "Bulk action bar",
          "Inset role='toolbar' shown when rows are checked: tabular count, Clear button, and bulk actions.",
        ],
        [
          "Group band",
          "Collapsible rounded header with chevron, optional status glyph, label, and muted count.",
        ],
        [
          "List row",
          "Full-width row with hover checkbox, leading glyphs/key, title, meta chips, trailing date/avatar, and neutral current highlight.",
        ],
        [
          "Polite announcer",
          "Persistent status live region announcing selection count changes and Clear.",
        ],
      ]}
      variantsNote="The full view pattern combines PageHeader, ViewToolbar in tabBarActions, DisplayOptions, and GroupedList starting 8 px below the tab bar (ENG-006 §15.3)."
      variants={<CombinedProjectView />}
      statesNote="With zero rows checked, the bulk bar hides and the neutral current row stands on its own."
      states={
        <ListViewFrame>
          <LiveGroupedList defaultSelectedKeys={new Set()} defaultCurrentId="del-142" />
        </ListViewFrame>
      }
      keyboard={[
        [
          "Arrow Down / Up, or J / K",
          "Moves focus through group bands and enabled rows in order.",
        ],
        ["Home / End", "Moves focus to the first or last band/row."],
        [
          "Arrow Left / Right",
          "Collapses or expands the focused group band (mirrored in RTL).",
        ],
        ["Space", "Toggles selection on the focused row (or toggles a band)."],
        ["X", "Toggles selection on the focused row."],
        [
          "Any other letter",
          "Is left for the app: a shortcut such as A or S can act on the focused row, which does not move.",
        ],
        [
          "Enter",
          "Opens the focused row (when no rows are checked, per PLT-69) or toggles a band.",
        ],
        ["Tab", "Moves between bulk bar actions, Clear, and the list."],
      ]}
      accessibility={[
        "ArrowUp, ArrowDown, Home, and End traverse both GroupBand headers and enabled ListRows.",
        "GroupBand headers expand with ArrowRight (ArrowLeft in RTL), collapse with ArrowLeft (ArrowRight in RTL), and toggle with Enter or Space.",
        "Bulk bar uses role='toolbar' with Tab-reachable controls; selection changes announce politely via the persistent live region.",
      ]}
      doItems={[
        "Group rows under collapsible GroupBand headers with counts; keep no extra gap between groups.",
        "Show the bulk bar only when one or more rows are checked, with count, bulk actions, and Clear.",
        "Keep current row highlighting neutral (bg.pressed with no visible outline, §22.1, and aria-current='true') and separate from checked rows.",
      ]}
      dontItems={[
        "Do not draw an accent bar on the current row (PLT-28, ENG-006 §16.1).",
        "Do not announce selection with role='alert' — selection updates use the persistent polite live region (ENG-006 §19.5).",
      ]}
      stylesheets={[
        stylesheetOf("GroupedList"),
        stylesheetOf("List"),
        stylesheetOf("GroupBand"),
        stylesheetOf("Button"),
      ]}
    />
  );
}
