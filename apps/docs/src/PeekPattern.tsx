// Patterns / Peek (Linear ENG-006 §7, §13.4, §14.2, §15.2, §16.4, §19.5, §19.7; ADR-013;
// PLT-53). Non-modal, inline-end docked card built on PeekPanel that keeps the underlying
// list interactive, with previous/next controls (K/J) and Escape focus return.
import {
  AppShell,
  Avatar,
  color,
  Copy,
  DateChip,
  Ellipsis,
  ExternalLink,
  IconButton,
  LabelChip,
  Link,
  List,
  ListRow,
  MenuItem,
  MenuTrigger,
  PageHeader,
  PeekPanel,
  PriorityIcon,
  priorityLabels,
  PropertyList,
  PropertyRow,
  radius,
  size,
  space,
  TaskStatusIcon,
  taskStatusLabels,
  Trash2,
  type,
  usePeekList,
  type PeekBreadcrumbItem,
} from "@vps/ui";
import { formatRelativeTime } from "@vps/ui/internal";
import { useMemo, useState, type CSSProperties } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { docsNow } from "./day";
import { hairline, textStyle } from "./foundation-page";
import { studioObjectTasks, type StudioObjectTask } from "./object-page-data";
import { LiveVpsSidebar } from "./Sidebar";

const local = {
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
  stage: {
    position: "relative",
    boxSizing: "border-box",
    inlineSize: "100%",
    blockSize: "100%",
    overflow: "hidden",
    background: color.bg.surface,
  },
  listPane: {
    blockSize: "100%",
    overflowY: "auto",
    padding: space["8"],
    boxSizing: "border-box",
  },
  keyText: {
    ...textStyle(type.meta),
    color: color.text.muted,
  },
  rowMeta: {
    display: "inline-flex",
    alignItems: "center",
    gap: space["8"],
  },
  peekBody: {
    display: "flex",
    flexDirection: "column",
    gap: space["16"],
  },
  peekTitle: {
    margin: 0,
    ...textStyle(type.title),
    color: color.text.primary,
  },
  peekDescription: {
    margin: 0,
    ...textStyle(type.reading),
    color: color.text.primary,
  },
  peekLabels: {
    display: "flex",
    flexWrap: "wrap",
    gap: space["6"],
  },
  peekSectionHeading: {
    margin: 0,
    ...textStyle(type.label),
    color: color.text.secondary,
  },
  peekComment: {
    display: "flex",
    flexDirection: "column",
    gap: space["4"],
    paddingBlockStart: space["8"],
    borderBlockStart: hairline,
  },
  peekCommentMeta: {
    display: "flex",
    alignItems: "center",
    gap: space["8"],
    ...textStyle(type.meta),
    color: color.text.muted,
  },
  peekAuthor: {
    ...textStyle(type["body-strong"]),
    color: color.text.primary,
  },
} satisfies Record<string, CSSProperties>;

function peekBreadcrumbFor(task: StudioObjectTask): PeekBreadcrumbItem[] {
  return [{ label: task.project, href: "#project" }, { label: task.key }];
}

export function ListWithPeekDemo({
  tasks = studioObjectTasks,
  initialPeekIndex = 0,
  peekBreadcrumbLabel = "Peek breadcrumb",
  onOpenFullPage,
  onAction,
  dir,
  narrow = false,
  withShell = true,
}: {
  tasks?: readonly StudioObjectTask[];
  /** Index of the task initially open in Peek, or `null` to start closed. */
  initialPeekIndex?: number | null;
  peekBreadcrumbLabel?: string;
  onOpenFullPage?: (taskId: string) => void;
  onAction?: (action: string, taskId: string) => void;
  dir?: "ltr" | "rtl";
  narrow?: boolean;
  withShell?: boolean;
}) {
  const [currentKey, setCurrentKey] = useState<string | null>(() =>
    initialPeekIndex !== null ? (tasks[initialPeekIndex]?.id ?? null) : null,
  );
  const taskKeys = useMemo(() => tasks.map((item) => item.id), [tasks]);
  const {
    listRef,
    onAction: onPeekAction,
    onFocusedKeyChange,
    onPrevious,
    onNext,
    isPreviousDisabled,
    isNextDisabled,
    returnFocus,
  } = usePeekList({
    keys: taskKeys,
    currentKey,
    onCurrentKeyChange: setCurrentKey,
  });

  const currentTask =
    currentKey !== null ? tasks.find((item) => item.id === currentKey) : undefined;

  const stage = (
    <div style={local.stage}>
      <div ref={listRef} style={local.listPane}>
        <List
          aria-label="Project tasks"
          selectionMode="none"
          onAction={onPeekAction}
          onFocusedKeyChange={onFocusedKeyChange}
        >
          {tasks.map((task) => (
            <ListRow
              key={task.id}
              id={task.id}
              isCurrent={currentTask?.id === task.id}
              leading={
                <span style={local.rowMeta}>
                  <PriorityIcon priority={task.priority} />
                  <span style={local.keyText}>{task.key}</span>
                  <TaskStatusIcon status={task.status} />
                </span>
              }
              title={task.title}
              trailing={
                <span style={local.rowMeta}>
                  <DateChip date={task.dueDate} />
                  <Avatar name={task.assignee} size="sm" />
                </span>
              }
            />
          ))}
        </List>
      </div>

      {currentTask ? (
        <PeekPanel
          isOpen
          onOpenChange={(open) => {
            if (!open) setCurrentKey(null);
          }}
          breadcrumb={peekBreadcrumbFor(currentTask)}
          breadcrumbLabel={peekBreadcrumbLabel}
          aria-label={currentTask.title}
          onPrevious={onPrevious}
          onNext={onNext}
          isPreviousDisabled={isPreviousDisabled}
          isNextDisabled={isNextDisabled}
          returnFocus={returnFocus}
          actions={
            <>
              <IconButton
                icon={ExternalLink}
                label="Open full page"
                variant="ghost"
                size="sm"
                onPress={() => onOpenFullPage?.(currentTask.id)}
              />
              <MenuTrigger
                aria-label="More actions"
                placement="bottom end"
                onAction={(key) => onAction?.(key, currentTask.id)}
                trigger={
                  <IconButton
                    icon={Ellipsis}
                    label="More actions"
                    variant="ghost"
                    size="sm"
                  />
                }
              >
                <MenuItem id="copy-link" icon={Link}>
                  Copy link
                </MenuItem>
                <MenuItem id="duplicate" icon={Copy}>
                  Duplicate
                </MenuItem>
                <MenuItem id="delete" icon={Trash2} isDanger>
                  Delete
                </MenuItem>
              </MenuTrigger>
            </>
          }
        >
          <div style={local.peekBody}>
            <h2 style={local.peekTitle}>{currentTask.title}</h2>
            <PropertyList aria-label="Task summary">
              <PropertyRow
                label="Status"
                value={taskStatusLabels[currentTask.status]}
                leading={<TaskStatusIcon status={currentTask.status} />}
              />
              <PropertyRow
                label="Priority"
                value={priorityLabels[currentTask.priority]}
                leading={<PriorityIcon priority={currentTask.priority} />}
              />
              <PropertyRow
                label="Assignee"
                value={currentTask.assignee}
                leading={<Avatar name={currentTask.assignee} size="sm" />}
              />
              <PropertyRow label="Due date" valueText={currentTask.dueDate}>
                <DateChip date={currentTask.dueDate} />
              </PropertyRow>
            </PropertyList>

            {currentTask.description.map((paragraph, index) => (
              <p key={index} style={local.peekDescription}>
                {paragraph}
              </p>
            ))}

            {currentTask.labels.length > 0 ? (
              <div style={local.peekLabels}>
                {currentTask.labels.map((label) => (
                  <LabelChip key={label.id} color={label.color}>
                    {label.name}
                  </LabelChip>
                ))}
              </div>
            ) : null}

            {(() => {
              const latest = currentTask.comments[currentTask.comments.length - 1];
              if (!latest) return null;
              return (
                <div style={local.peekComment}>
                  <h3 style={local.peekSectionHeading}>Latest update</h3>
                  <div style={local.peekCommentMeta}>
                    <Avatar name={latest.author} size="xs" />
                    <span style={local.peekAuthor}>{latest.author}</span>
                    <span>{formatRelativeTime(latest.createdAt, { now: docsNow })}</span>
                  </div>
                  <p style={local.peekDescription}>{latest.body}</p>
                </div>
              );
            })()}
          </div>
        </PeekPanel>
      ) : null}
    </div>
  );

  const frameStyle = narrow ? local.narrowFrame : local.frame;

  if (!withShell) {
    return (
      <div dir={dir} style={frameStyle}>
        {stage}
      </div>
    );
  }

  return (
    <div dir={dir} style={frameStyle}>
      <AppShell
        sidebarMode={narrow ? "overlay" : "docked"}
        mainLabel="Q4 Platform Audit tasks"
        sidebar={<LiveVpsSidebar onSearch={() => {}} onNew={() => {}} />}
        header={
          <PageHeader
            breadcrumb={[
              { id: "clients", label: "Clients", href: "#clients" },
              { id: "project", label: "Q4 Platform Audit" },
            ]}
            tabs={[
              { id: "tasks", label: "Tasks" },
              { id: "board", label: "Board" },
            ]}
            defaultSelectedTabKey="tasks"
          />
        }
      >
        {stage}
      </AppShell>
    </div>
  );
}

export function PeekPatternPage() {
  return (
    <UsagePage
      title="Peek"
      summary="A non-modal, inline-end docked card built on PeekPanel that lets you inspect an object without leaving the list. No scrim, no focus trap: the list behind stays interactive, J/K step through items, and Escape closes and returns focus to the current row."
      links="ENG-006 §7, §13.4, §14.2, §15.2, §16.4, §19.5, §19.7, §20.3 · ADR-013 · PLT-53, PLT-106"
      outerLandmark={false}
      purposeNote="Inspect a task from a list without losing place. Wire List, GroupedList, Table or Board with usePeekList (and onFocusedKeyChange) so Enter opens Peek, J/K or arrow keys move through items with focus-follow, and Escape closes and returns focus to the current row."
      purpose={<ListWithPeekDemo />}
      anatomy={[
        [
          "Header",
          "Breadcrumb nav (parent > object key), Previous (K) and Next (J) circle icon buttons, Open full page, overflow menu, and Close (Esc).",
        ],
        [
          "Body",
          "Scrollable region (tabIndex 0) using type/reading for description and updates, plus a compact summary PropertyList.",
        ],
        [
          "Underlying list",
          "Remains interactive with no scrim and no focus trap; the open item keeps its neutral current highlight.",
        ],
      ]}
      variantsNote="Docked card over a full-width list and capped cleanly inside narrow containers."
      variants={
        <div style={{ display: "grid", gap: space["16"], inlineSize: "100%" }}>
          <SpecimenRow label="Narrow width">
            <ListWithPeekDemo
              narrow
              peekBreadcrumbLabel="Narrow peek breadcrumb"
              withShell={false}
            />
          </SpecimenRow>
        </div>
      }
      statesNote="Previous disables on the first item; Next disables on the last item while keeping focus inside the panel."
      states={
        <div style={{ display: "grid", gap: space["16"], inlineSize: "100%" }}>
          <SpecimenRow label="Last item (Next disabled)">
            <ListWithPeekDemo
              initialPeekIndex={studioObjectTasks.length - 1}
              peekBreadcrumbLabel="Last item peek breadcrumb"
              withShell={false}
            />
          </SpecimenRow>
        </div>
      }
      keyboard={[
        [
          "Enter (on list row)",
          "Opens Peek for the focused row and moves focus into the dialog.",
        ],
        [
          "J / Next button",
          "Steps to the next item and moves list focus to the new row when focus is in the list (bypassing type-ahead).",
        ],
        [
          "K / Previous button",
          "Steps to the previous item and moves list focus to the new row when focus is in the list (bypassing type-ahead).",
        ],
        [
          "ArrowUp / ArrowDown",
          "Moves row focus in the list and updates the open Peek via onFocusedKeyChange / usePeekList.",
        ],
        [
          "Tab / Shift+Tab",
          "Moves freely between the peek card and the list behind it (no focus trap).",
        ],
        ["Escape", "Closes Peek and returns focus to the currently peeked list row."],
      ]}
      accessibility={[
        "Uses role='dialog' with aria-modal='false' so assistive technology knows the list behind remains operable.",
        "No scrim and no focus trap; keyboard users can tab out to the list or close with Escape.",
        "Disabling Previous or Next at the list ends keeps focus inside the peek dialog instead of dropping it to document.body.",
      ]}
      doItems={[
        "Return focus to the currently peeked row when Escape or Close is pressed.",
        "Keep the list interactive so clicking another row updates the peek in place.",
      ]}
      dontItems={[
        "Do not add a scrim or focus trap to Peek; use Dialog for modal tasks.",
        "Do not steal J/K when focus is inside a text input or another overlay.",
      ]}
      stylesheets={[
        stylesheetOf("PeekPanel"),
        stylesheetOf("List"),
        stylesheetOf("PropertyRow"),
      ]}
    />
  );
}
