// Patterns / Object page (Linear ENG-006 §7, §13.4, §14.2, §15.2, §15.3, §16.6, §19.5,
// §19.7; ADR-013; PLT-53). Centred reading column (max 760) with type/reading description,
// comments and activity, beside a 320 inline-end complementary properties panel of
// collapsible Panel sections (Properties, Labels, Project, Relations).
import {
  AppShell,
  Avatar,
  Button,
  color,
  DateChip,
  EmptyState,
  IconButton,
  LabelChip,
  Link,
  List,
  ListRow,
  MenuItem,
  MessageSquare,
  ObjectPage,
  ObjectPageSection,
  PageHeader,
  PanelSection,
  PanelStack,
  Plus,
  PriorityIcon,
  priorityLabels,
  PropertyList,
  PropertyRow,
  radius,
  size,
  space,
  StatusLabel,
  TaskStatusIcon,
  taskStatusLabels,
  TextArea,
  Trash2,
  type,
  ViewToolbar,
  type Key,
  type ObjectPagePanelLayout,
  type Priority,
  type TaskStatus,
} from "@vps/ui";
import { formatFullTime, formatRelativeTime } from "@vps/ui/internal";
import { useId, useState, type CSSProperties } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { docsNow } from "./day";
import { hairline, textStyle } from "./foundation-page";
import {
  longDescriptionParagraphs,
  studioAssigneeOptions,
  studioObjectTasks,
  studioPriorityOptions,
  studioStatusOptions,
  type ObjectComment,
  type StudioObjectTask,
} from "./object-page-data";
import { LiveVpsSidebar } from "./Sidebar";

const local = {
  keyText: {
    ...textStyle(type.meta),
    color: color.text.muted,
  },
  activityList: {
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "flex",
    flexDirection: "column",
    gap: space["16"],
  },
  activityItem: {
    display: "flex",
    alignItems: "flex-start",
    gap: space["12"],
  },
  activityAvatar: {
    flex: "none",
    paddingBlockStart: space["2"],
  },
  activityContent: {
    flex: 1,
    minInlineSize: 0,
    display: "flex",
    flexDirection: "column",
    gap: space["4"],
  },
  activityHeader: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    gap: space["8"],
  },
  authorName: {
    ...textStyle(type["body-strong"]),
    color: color.text.primary,
  },
  timestamp: {
    ...textStyle(type.meta),
    color: color.text.muted,
  },
  readingBody: {
    margin: 0,
    ...textStyle(type.reading),
    color: color.text.primary,
  },
  composer: {
    display: "flex",
    flexDirection: "column",
    gap: space["8"],
    marginBlockStart: space["16"],
  },
  composerActions: {
    display: "flex",
    justifyContent: "flex-end",
  },
  labelsWrap: {
    display: "flex",
    flexWrap: "wrap",
    gap: space["6"],
  },
  frame: {
    blockSize: size.overlay["dialog-lg"],
    inlineSize: "100%",
    border: hairline,
    borderRadius: radius.card,
    overflow: "hidden",
    background: color.bg.canvas,
  },
  narrowFrame: {
    blockSize: size.overlay["dialog-lg"],
    inlineSize: size.overlay["dialog-md"],
    maxInlineSize: "100%",
    border: hairline,
    borderRadius: radius.card,
    overflow: "hidden",
    background: color.bg.canvas,
  },
  relationMeta: {
    ...textStyle(type.meta),
    color: color.text.muted,
  },
} satisfies Record<string, CSSProperties>;

const primaryTask: StudioObjectTask = studioObjectTasks[0] ?? {
  id: "del-214",
  key: "DEL-214",
  title: "Migrate client billing export to multi-currency ledger",
  status: "in_progress",
  priority: "high",
  assignee: "Ayesha Khan",
  dueDate: "2026-12-11" as StudioObjectTask["dueDate"],
  estimate: "6 h 30 m",
  project: "Q4 Platform Audit",
  client: "Northbridge Advisory",
  milestone: "Phase 2 — Billing cutover",
  description: [],
  labels: [],
  relations: [],
  comments: [],
};

/** Fixture-driven comments and activity list plus composer (TextArea + primary Button). */
export function ObjectActivityStream({
  initialComments,
  currentUser = "Ayesha Khan",
}: {
  initialComments: readonly ObjectComment[];
  currentUser?: string;
}) {
  const [comments, setComments] = useState<readonly ObjectComment[]>(initialComments);
  const [draft, setDraft] = useState("");
  const canSubmit = draft.trim().length > 0;

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setComments((prev) => [
      ...prev,
      {
        id: `comment-${prev.length + 1}`,
        author: currentUser,
        createdAt: docsNow,
        kind: "comment",
        body: trimmed,
      },
    ]);
    setDraft("");
  };

  return (
    <div>
      {comments.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          size="inline"
          title="No comments yet"
          description="Add a note for the delivery team or record a client decision below."
        />
      ) : (
        <ol aria-label="Comments and activity" style={local.activityList}>
          {comments.map((entry) => {
            const relative = formatRelativeTime(entry.createdAt, { now: docsNow });
            const full = formatFullTime(entry.createdAt);
            const iso =
              entry.createdAt instanceof Date
                ? entry.createdAt.toISOString()
                : String(entry.createdAt);
            return (
              <li key={entry.id} style={local.activityItem}>
                <span style={local.activityAvatar}>
                  <Avatar name={entry.author} size="sm" />
                </span>
                <div style={local.activityContent}>
                  <div style={local.activityHeader}>
                    <span style={local.authorName}>{entry.author}</span>
                    <time dateTime={iso} title={full} style={local.timestamp}>
                      {relative}
                    </time>
                  </div>
                  <p style={local.readingBody}>{entry.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div style={local.composer}>
        <TextArea
          label="Add a comment"
          placeholder="Write a comment…"
          value={draft}
          onChange={setDraft}
          rows={3}
        />
        <div style={local.composerActions}>
          <Button
            variant="primary"
            size="sm"
            isDisabled={!canSubmit}
            onPress={handleSubmit}
          >
            Comment
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Collapsible PanelSection stack: Properties, Labels, Project, Relations. */
export function ObjectPropertiesPanel({
  task = primaryTask,
  defaultExpanded = { properties: true, labels: true, project: true, relations: true },
  onRelationAction,
}: {
  task?: StudioObjectTask;
  defaultExpanded?: {
    properties?: boolean;
    labels?: boolean;
    project?: boolean;
    relations?: boolean;
  };
  onRelationAction?: (key: Key) => void;
}) {
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [assigneeId, setAssigneeId] = useState<Key>("ayesha");
  const assignee =
    studioAssigneeOptions.find((option) => option.id === assigneeId)?.label ??
    task.assignee;

  return (
    <PanelStack>
      <PanelSection
        title="Properties"
        defaultExpanded={defaultExpanded.properties ?? true}
      >
        <PropertyList aria-label="Task properties">
          <PropertyRow
            label="Status"
            value={taskStatusLabels[status]}
            leading={<TaskStatusIcon status={status} />}
            options={studioStatusOptions}
            selectedKey={status}
            onSelectionChange={(key) => setStatus(key as TaskStatus)}
          />
          <PropertyRow
            label="Priority"
            value={priorityLabels[priority]}
            leading={<PriorityIcon priority={priority} />}
            options={studioPriorityOptions}
            selectedKey={priority}
            onSelectionChange={(key) => setPriority(key as Priority)}
          />
          <PropertyRow
            label="Assignee"
            value={assignee}
            leading={<Avatar name={assignee} size="sm" />}
            options={studioAssigneeOptions}
            selectedKey={assigneeId}
            onSelectionChange={setAssigneeId}
          />
          <PropertyRow label="Due date" valueText={task.dueDate}>
            <DateChip date={task.dueDate} />
          </PropertyRow>
          <PropertyRow label="Estimate" value={task.estimate} />
        </PropertyList>
      </PanelSection>

      <PanelSection
        title="Labels"
        defaultExpanded={defaultExpanded.labels ?? true}
        add={{ label: "Add label", onAction: () => {} }}
      >
        <div style={local.labelsWrap}>
          {task.labels.map((label) => (
            <LabelChip key={label.id} color={label.color}>
              {label.name}
            </LabelChip>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="Project" defaultExpanded={defaultExpanded.project ?? true}>
        <PropertyList aria-label="Project details">
          <PropertyRow label="Project" value={task.project} />
          <PropertyRow label="Client" value={task.client} />
          <PropertyRow label="Milestone" value={task.milestone} />
        </PropertyList>
      </PanelSection>

      <PanelSection
        title="Relations"
        defaultExpanded={defaultExpanded.relations ?? true}
        add={{ label: "Add relation", onAction: () => {} }}
      >
        <List aria-label="Related tasks" selectionMode="none" onAction={onRelationAction}>
          {task.relations.map((rel) => (
            <ListRow
              key={rel.id}
              id={rel.id}
              leading={<TaskStatusIcon status={rel.status} />}
              title={rel.title}
              trailing={<span style={local.relationMeta}>{rel.relation}</span>}
            />
          ))}
        </List>
      </PanelSection>
    </PanelStack>
  );
}

/** An object page with a title that is edited in place (§22.5); it keeps the last title. */
export function EditableTitlePage({
  initialTitle = primaryTask.title,
  onTitleChange,
}: {
  initialTitle?: string;
  onTitleChange?: (title: string) => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  return (
    <div style={local.frame}>
      <ObjectPage
        title={title}
        onTitleChange={(next) => {
          setTitle(next);
          onTitleChange?.(next);
        }}
        titleMeta={<span style={local.keyText}>{primaryTask.key}</span>}
        description={
          <p>Press the title to rename the task. The page around it does not move.</p>
        }
      />
    </div>
  );
}

/** Combined AppShell + PageHeader + ViewToolbar panel toggle + ObjectPage. */
export function RealisticObjectPage({
  task = primaryTask,
  defaultPanelOpen = true,
  panelLayout = "auto",
  panelLabel = "Task properties",
  breadcrumbLabel = "Breadcrumb",
  comments = task.comments,
  description = task.description,
  defaultExpanded,
  dir,
  narrow = false,
  withShell = true,
}: {
  task?: StudioObjectTask;
  defaultPanelOpen?: boolean;
  panelLayout?: ObjectPagePanelLayout;
  panelLabel?: string;
  breadcrumbLabel?: string;
  comments?: readonly ObjectComment[];
  description?: readonly string[];
  defaultExpanded?: {
    properties?: boolean;
    labels?: boolean;
    project?: boolean;
    relations?: boolean;
  };
  dir?: "ltr" | "rtl";
  narrow?: boolean;
  withShell?: boolean;
}) {
  const [panelOpen, setPanelOpen] = useState(defaultPanelOpen);
  const [favourite, setFavourite] = useState(false);
  const [selectedTab, setSelectedTab] = useState<Key>("overview");
  const panelId = useId();

  const header = (
    <PageHeader
      breadcrumbLabel={breadcrumbLabel}
      breadcrumb={[
        { id: "clients", label: "Clients", href: "#clients" },
        { id: "project", label: task.project, href: "#project" },
        { id: "task", label: task.key },
      ]}
      isFavourite={favourite}
      onFavouriteChange={setFavourite}
      menu={
        <>
          <MenuItem id="copy-link" icon={Link}>
            Copy link
          </MenuItem>
          <MenuItem id="delete" icon={Trash2} isDanger>
            Delete task
          </MenuItem>
        </>
      }
      actions={
        <>
          <IconButton icon={Link} label="Copy link" variant="ghost" size="sm" />
          <Button variant="primary" size="sm" iconStart={Plus}>
            Log time
          </Button>
        </>
      }
      tabs={[
        { id: "overview", label: "Overview" },
        { id: "activity", label: "Activity" },
      ]}
      selectedTabKey={selectedTab}
      onTabSelectionChange={setSelectedTab}
      tabBarActions={
        <ViewToolbar
          label="Object panel options"
          collapseMode="never"
          isPanelSelected={panelOpen}
          onPanelChange={setPanelOpen}
          panelLabel="Properties panel"
          panelControlsId={panelId}
        />
      }
    />
  );

  const objectPage = (
    <ObjectPage
      title={task.title}
      titleMeta={
        <>
          <span style={local.keyText}>{task.key}</span>
          <StatusLabel tone="info">{taskStatusLabels[task.status]}</StatusLabel>
        </>
      }
      description={
        <>
          {description.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </>
      }
      panel={<ObjectPropertiesPanel task={task} defaultExpanded={defaultExpanded} />}
      panelLabel={panelLabel}
      panelId={panelId}
      isPanelOpen={panelOpen}
      panelLayout={panelLayout}
    >
      <ObjectPageSection title="Comments and activity">
        <ObjectActivityStream initialComments={comments} />
      </ObjectPageSection>
    </ObjectPage>
  );

  const frameStyle = narrow ? local.narrowFrame : local.frame;

  if (!withShell) {
    return (
      <div dir={dir} style={frameStyle}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            blockSize: "100%",
            background: color.bg.surface,
          }}
        >
          {header}
          <div style={{ flex: 1, minBlockSize: 0 }}>{objectPage}</div>
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} style={frameStyle}>
      <AppShell
        sidebarMode={narrow ? "overlay" : "docked"}
        mainLabel={task.title}
        sidebar={<LiveVpsSidebar onSearch={() => {}} onNew={() => {}} />}
        header={header}
      >
        {objectPage}
      </AppShell>
    </div>
  );
}

/** Two sections: one that closes and keeps its action, and a plain one, on the same edge. */
export function CollapsibleSections({
  onExpandedChange,
}: {
  onExpandedChange?: (isExpanded: boolean) => void;
}) {
  return (
    <div style={{ display: "grid", gap: space["32"], inlineSize: "100%" }}>
      <ObjectPageSection
        title="Deliverables"
        isCollapsible
        onExpandedChange={onExpandedChange}
        actions={
          <Button variant="ghost" size="sm">
            View all
          </Button>
        }
      >
        Kick-off report, Data model, Acceptance test plan
      </ObjectPageSection>
      <ObjectPageSection title="Notes">
        Shared with the client every Friday.
      </ObjectPageSection>
    </div>
  );
}

export function ObjectPageDocsPage() {
  return (
    <UsagePage
      title="Object page"
      summary="A centred reading column (max 760) using type/reading for description, comments and activity, paired with a 320 inline-end complementary properties panel holding collapsible Panel sections."
      links="ENG-006 §7, §13.4, §14.2, §15.2, §15.3, §16.6, §19.5, §19.7, §22.5 · ADR-013 · PLT-53 · PLT-135"
      outerLandmark={false}
      purposeNote="Single-object view for tasks, deliverables and change orders inside AppShell and PageHeader. Toggle the properties panel from the tab bar; the reading column stays centred."
      purpose={
        <RealisticObjectPage
          panelLabel="Task properties"
          breadcrumbLabel="Object page breadcrumb"
        />
      }
      anatomy={[
        [
          "Reading column",
          "Centred column (max 760, derived from size.overlay.dialog-lg + space.40) holding the page h1 title, type/reading description (8 below title), and sections spaced 32 apart.",
        ],
        [
          "Title",
          "The page h1. With onTitleChange it is edited in place: at rest it looks the same, with a hover fill, and while editing it is a field of the same size with the field border.",
        ],
        [
          "Properties panel",
          "Inline-end complementary aside (320, size.panel.properties) containing a PanelStack of collapsible PanelSection cards: Properties, Labels, Project and Relations. The column has no fill and no side line; its cards sit on the sheet (§22.5).",
        ],
        [
          "Panel toggle",
          "ViewToolbar panel toggle in PageHeader tabBarActions hides and shows the entire properties panel while keeping the reading column centred. Pass isPanelOpen={false} to hide the panel for one view, such as a tab that needs the whole width.",
        ],
        [
          "Comments and activity",
          "Fixture-driven stream with Avatar, author name, relative timestamp via formatRelativeTime, type/reading body, and a TextArea + primary Button composer disabled when empty.",
        ],
      ]}
      variantsNote="Panel shown beside the reading column, panel hidden with reading column centred, and stacked below the reading column at narrow widths."
      variants={
        <div style={{ display: "grid", gap: space["16"], inlineSize: "100%" }}>
          <SpecimenRow label="Panel hidden (reading column stays centred)">
            <RealisticObjectPage
              defaultPanelOpen={false}
              panelLabel="Task properties (hidden)"
              breadcrumbLabel="Panel hidden breadcrumb"
              withShell={false}
            />
          </SpecimenRow>
          <SpecimenRow label="Narrow width (panel stacked below reading column)">
            <RealisticObjectPage
              narrow
              panelLayout="stacked"
              panelLabel="Task properties (stacked)"
              breadcrumbLabel="Narrow stacked breadcrumb"
              withShell={false}
            />
          </SpecimenRow>
        </div>
      }
      statesNote="An editable title, empty comments, long multi-paragraph reading text, and collapsed panel sections."
      states={
        <div style={{ display: "grid", gap: space["16"], inlineSize: "100%" }}>
          <SpecimenRow label="Editable title">
            <EditableTitlePage />
          </SpecimenRow>
          <SpecimenRow label="Collapsible section">
            <CollapsibleSections />
          </SpecimenRow>
          <SpecimenRow label="Empty comments">
            <RealisticObjectPage
              comments={[]}
              panelLabel="Task properties (empty comments)"
              breadcrumbLabel="Empty comments breadcrumb"
              withShell={false}
            />
          </SpecimenRow>
          <SpecimenRow label="Long reading text">
            <RealisticObjectPage
              description={longDescriptionParagraphs}
              panelLabel="Task properties (long text)"
              breadcrumbLabel="Long text breadcrumb"
              withShell={false}
            />
          </SpecimenRow>
        </div>
      }
      keyboard={[
        ["Enter / Space on an editable title", "Edits it, with the caret at the end."],
        ["Enter while editing", "Saves the title and returns focus to it."],
        [
          "Escape while editing",
          "Cancels, brings the old title back and returns focus to it.",
        ],
        [
          "Tab while editing",
          "Leaves the field, which saves. An empty title is not saved.",
        ],
        [
          "Tab / Shift+Tab",
          "Move across header controls, reading column, composer and panel sections.",
        ],
        [
          "Enter / Space",
          "Toggle the Properties panel button, or close and open a PanelSection or an ObjectPageSection with isCollapsible. The section's actions stay.",
        ],
        [
          "ArrowUp / ArrowDown",
          "Move through editable PropertyRow menus or the Relations list.",
        ],
      ]}
      accessibility={[
        "The object title is the page h1; reading-column sections and PanelSection cards use h2 so heading levels never skip.",
        "An editable title is a button inside the h1, described as Edit title, and the field that replaces it is inside the same h1, so the heading never leaves the page.",
        "The properties panel is a named complementary landmark (<aside aria-label=...>) wired to the tab bar toggle via aria-controls; when hidden it is marked inert.",
        "Every collapsible PanelSection header is a disclosure button with aria-expanded.",
        "All layout CSS uses logical properties (inline-size, margin-inline, inset-inline-end) so RTL mirrors cleanly.",
      ]}
      doItems={[
        "Use type/reading (15/24) for descriptions, comments and activity bodies.",
        "Keep the reading column centred when the properties panel is hidden.",
        "Disable the comment submit button while the composer is empty or whitespace-only.",
      ]}
      dontItems={[
        "Do not use type/reading for PropertyRow labels, list rows, menus or chrome.",
        "Do not trap focus inside the properties panel; it is a complementary landmark, not a modal.",
      ]}
      stylesheets={[
        stylesheetOf("ObjectPage"),
        stylesheetOf("PanelSection"),
        stylesheetOf("PropertyRow"),
      ]}
    />
  );
}
