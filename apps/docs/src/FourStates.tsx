// Patterns / Four states (Linear ENG-006 §6, §7, §8, §19.4, §19.5, §19.7; ADR-013;
// PLT-83, PLT-96). Loading, empty, error and populated for list, board and panel using the
// existing state components and fictional Vulto Studio fixtures.
import {
  Avatar,
  Board,
  BoardCard,
  BoardColumn,
  color,
  DateChip,
  EmptyState,
  ErrorState,
  FolderKanban,
  GroupBand,
  GroupedList,
  LabelChip,
  ListRow,
  ListTodo,
  LoadingState,
  NoPermissionState,
  PanelSection,
  PanelStack,
  PriorityIcon,
  PropertyList,
  PropertyRow,
  radius,
  size,
  SlidersHorizontal,
  space,
  StatusLabel,
  Switch,
  Tabs,
  TaskStatusIcon,
  type,
  type CalloutRaisedBy,
  type HeadingLevel,
  type Key,
  type TabItem,
} from "@vps/ui";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import {
  nextStateAfterCreate,
  nextStateAfterRetry,
  shouldShowEmptyAction,
  studioBoardStatuses,
  studioBoardTasks,
  studioListGroups,
  studioListTasks,
  studioPanelProperties,
  surfaceLabels,
  surfaceLoadingLabel,
  surfaceRegionLabel,
  type RetryOutcome,
  type SurfaceKind,
  type ViewState,
  viewStateLabels,
  viewStates,
} from "./four-states-data";
import { hairline, textStyle } from "./foundation-page";

/** Ends a simulated retry: `"succeed"` loads the surface, `"fail"` keeps the error and alerts. */
export type SettleRetry = (finish: (outcome: RetryOutcome) => void) => void;

const local = {
  stack: {
    display: "grid",
    gap: space["16"],
    inlineSize: "100%",
  },
  surfaceCard: {
    display: "grid",
    gap: space["12"],
    inlineSize: "100%",
  },
  controlsBar: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space["12"],
  },
  surfaceTitle: {
    ...textStyle(type.subtitle),
    margin: 0,
    color: color.text.primary,
  },
  frame: {
    boxSizing: "border-box",
    inlineSize: "100%",
    backgroundColor: color.bg.surface,
    color: color.text.primary,
    border: hairline,
    borderRadius: radius.panel,
    overflow: "hidden",
  },
  framePadded: {
    padding: space["12"],
  },
  narrowFrame: {
    maxInlineSize: size.overlay["dialog-sm"],
  },
  panelWrap: {
    inlineSize: size.panel.properties,
    maxInlineSize: "100%",
  },
  panelNarrowWrap: {
    inlineSize: "100%",
    maxInlineSize: size.panel.properties,
  },
  rowMeta: {
    display: "inline-flex",
    alignItems: "center",
    gap: space["8"],
  },
  rowKey: {
    ...textStyle(type.body),
    color: color.text.muted,
    whiteSpace: "nowrap",
  },
  rowLeading: {
    display: "inline-flex",
    alignItems: "center",
    gap: space["6"],
  },
} satisfies Record<string, CSSProperties>;

function focusElementSafely(element: HTMLElement | null): void {
  if (!element) return;
  if (!element.hasAttribute("tabindex") && element.tabIndex < 0) {
    element.setAttribute("tabindex", "-1");
  }
  element.focus();
}

/** Interactive default settle for the docs site: first retry fails (alert), second succeeds. */
function useDocsRetrySettle(): SettleRetry {
  const attempts = useRef(0);
  return (finish) => {
    attempts.current += 1;
    const outcome: RetryOutcome = attempts.current > 1 ? "succeed" : "fail";
    queueMicrotask(() => finish(outcome));
  };
}

function PopulatedList() {
  return (
    <GroupedList aria-label="Vulto Studio tasks" selectionMode="multiple">
      {studioListGroups.map((group) => {
        const items = studioListTasks.filter((task) => task.status === group.id);
        return (
          <GroupBand
            key={group.id}
            label={group.label}
            count={items.length}
            glyph={<TaskStatusIcon status={group.id} decorative />}
          >
            {items.map((task) => (
              <ListRow
                key={task.id}
                id={task.id}
                title={task.title}
                leading={
                  <span style={local.rowLeading}>
                    <PriorityIcon priority={task.priority} decorative />
                    <span style={local.rowKey}>{task.key}</span>
                    <TaskStatusIcon status={task.status} decorative />
                  </span>
                }
                trailing={
                  <span style={local.rowMeta}>
                    {task.label ? (
                      <LabelChip color={task.label.color}>{task.label.name}</LabelChip>
                    ) : null}
                    {task.due ? <DateChip date={task.due} /> : null}
                    <Avatar name={task.assignee} size="sm" />
                  </span>
                }
              />
            ))}
          </GroupBand>
        );
      })}
    </GroupedList>
  );
}

function PopulatedBoard() {
  const [current, setCurrent] = useState<Key | undefined>("vst-202");
  return (
    <Board aria-label="Vulto Studio board" onAction={(id) => setCurrent(id)}>
      {studioBoardStatuses.map((status) => (
        <BoardColumn key={status} status={status}>
          {studioBoardTasks
            .filter((task) => task.status === status)
            .map((task) => (
              <BoardCard
                key={task.id}
                id={task.id}
                taskKey={task.key}
                title={task.title}
                status={task.status}
                priority={task.priority}
                assignee={{ name: task.assignee }}
                dueDate={task.due}
                createdOn={task.createdOn}
                estimateMinutes={task.estimateMinutes}
                subtasks={task.subtasks}
                labels={task.label ? [task.label] : undefined}
                isCurrent={current === task.id}
              />
            ))}
        </BoardColumn>
      ))}
    </Board>
  );
}

function PopulatedPanelContent() {
  return (
    <PropertyList aria-label="Vulto Studio project properties">
      {studioPanelProperties.map((prop) => {
        if (prop.kind === "status" && prop.tone) {
          return (
            <PropertyRow key={prop.id} label={prop.label} value={prop.value}>
              <StatusLabel tone={prop.tone}>{prop.value}</StatusLabel>
            </PropertyRow>
          );
        }
        if (prop.kind === "person") {
          return (
            <PropertyRow
              key={prop.id}
              label={prop.label}
              value={prop.value}
              leading={<Avatar name={prop.value} size="sm" />}
            />
          );
        }
        if (prop.kind === "date" && prop.date) {
          return (
            <PropertyRow key={prop.id} label={prop.label} value={prop.value}>
              <DateChip date={prop.date} />
            </PropertyRow>
          );
        }
        if (prop.kind === "label" && prop.chipColor) {
          return (
            <PropertyRow key={prop.id} label={prop.label} value={prop.value}>
              <LabelChip color={prop.chipColor}>{prop.value}</LabelChip>
            </PropertyRow>
          );
        }
        return <PropertyRow key={prop.id} label={prop.label} value={prop.value} />;
      })}
    </PropertyList>
  );
}

export interface FourStatesSurfaceProps {
  surface: SurfaceKind;
  /** Controlled state for stories and showcases. */
  state?: ViewState;
  /** Uncontrolled starting state. */
  defaultState?: ViewState;
  onStateChange?: (state: ViewState) => void;
  /** Whether the user has permission to create items in the empty state. */
  canCreate?: boolean;
  /** Whether an error arrived with the page or answered a user action (ENG-006 §19.5). */
  raisedBy?: CalloutRaisedBy;
  /** Shows the Tabs switcher and Can create toggle above the surface. */
  showControls?: boolean;
  /** Constrains the frame to narrow width for responsive verification. */
  narrow?: boolean;
  /** Text direction for RTL verification. */
  dir?: "ltr" | "rtl";
  /** Heading level for page-sized EmptyState and ErrorState titles. */
  headingLevel?: HeadingLevel;
  /** Optional deterministic settle hook for story plays and tests. */
  settleRetry?: SettleRetry;
  /** Optional callback when the user activates an EmptyState create action. */
  onCreate?: (surface: SurfaceKind) => void;
}

export function FourStatesSurface({
  surface,
  state,
  defaultState = "populated",
  onStateChange,
  canCreate: canCreateProp = true,
  raisedBy = "page",
  showControls = false,
  narrow = false,
  dir,
  headingLevel = 3,
  settleRetry,
  onCreate,
}: FourStatesSurfaceProps) {
  const [internalState, setInternalState] = useState<ViewState>(defaultState);
  const [canCreateInternal, setCanCreateInternal] = useState(canCreateProp);
  const [isRetrying, setIsRetrying] = useState(false);

  const currentState = state ?? internalState;
  const canCreate = showControls ? canCreateInternal : canCreateProp;

  const contentRef = useRef<HTMLDivElement>(null);
  const focusContentOnPopulate = useRef(false);
  const defaultSettle = useDocsRetrySettle();

  const updateState = (next: ViewState) => {
    setIsRetrying(false);
    if (state === undefined) setInternalState(next);
    onStateChange?.(next);
  };

  // When an EmptyState primary action transitions the surface to populated, move focus to the
  // populated container so focus is not lost when the EmptyState button unmounts.
  useEffect(() => {
    if (currentState !== "populated" || !focusContentOnPopulate.current) return;
    focusContentOnPopulate.current = false;
    focusElementSafely(contentRef.current);
  }, [currentState]);

  const handleCreate = () => {
    onCreate?.(surface);
    const next = nextStateAfterCreate(canCreate);
    if (next === "populated") {
      focusContentOnPopulate.current = true;
      updateState(next);
    }
  };

  const handleRetry = () => {
    setIsRetrying(true);
    const run = settleRetry ?? defaultSettle;
    run((outcome) => {
      setIsRetrying(false);
      const next = nextStateAfterRetry(outcome);
      if (next === "populated") {
        updateState("populated");
      }
    });
  };

  const tabs: readonly TabItem[] = viewStates.map((item) => ({
    id: item,
    label: viewStateLabels[item],
  }));

  const renderSurfaceBody = (): ReactNode => {
    if (currentState === "loading") {
      if (surface === "panel") {
        return <LoadingState label={surfaceLoadingLabel(surface)} shape="spinner" />;
      }
      return <LoadingState label={surfaceLoadingLabel(surface)} shape="list" rows={4} />;
    }

    if (currentState === "empty") {
      const showAction = shouldShowEmptyAction(canCreate);
      if (surface === "list") {
        return (
          <EmptyState
            size="page"
            headingLevel={headingLevel}
            icon={ListTodo}
            title="No tasks yet"
            description={
              showAction
                ? "Tasks for Vulto Studio appear here once created."
                : "Ask a project manager to assign or create tasks for Vulto Studio."
            }
            action={
              showAction
                ? { label: "New task", variant: "primary", onAction: handleCreate }
                : undefined
            }
          />
        );
      }
      if (surface === "board") {
        return (
          <EmptyState
            size="page"
            headingLevel={headingLevel}
            icon={FolderKanban}
            title="No board tasks yet"
            description={
              showAction
                ? "Create a task to populate the Vulto Studio delivery board."
                : "Ask a project manager to add tasks to this board."
            }
            action={
              showAction
                ? { label: "New task", variant: "primary", onAction: handleCreate }
                : undefined
            }
          />
        );
      }
      return (
        <EmptyState
          size="inline"
          icon={SlidersHorizontal}
          title="No properties set"
          description={
            showAction
              ? "Add metadata to track owner, client and target date."
              : "Ask a workspace admin to set project properties."
          }
          action={
            showAction
              ? { label: "Add property", variant: "primary", onAction: handleCreate }
              : undefined
          }
        />
      );
    }

    if (currentState === "error") {
      if (surface === "list") {
        return (
          <ErrorState
            size="page"
            headingLevel={headingLevel}
            title="Tasks did not load"
            description="Check your connection and try again."
            details="GET /projects/vulto-studio/tasks: 503 Service Unavailable"
            isPending={isRetrying}
            focusAfterRetryRef={contentRef}
            raisedBy={raisedBy}
            onRetry={handleRetry}
          />
        );
      }
      if (surface === "board") {
        return (
          <ErrorState
            size="page"
            headingLevel={headingLevel}
            title="Board did not load"
            description="Check your connection and try again."
            details="GET /projects/vulto-studio/board: 503 Service Unavailable"
            isPending={isRetrying}
            focusAfterRetryRef={contentRef}
            raisedBy={raisedBy}
            onRetry={handleRetry}
          />
        );
      }
      return (
        <ErrorState
          size="inline"
          title="Properties did not load"
          description="Check your connection and try again."
          details="GET /projects/vulto-studio/properties: 503 Service Unavailable"
          isPending={isRetrying}
          focusAfterRetryRef={contentRef}
          raisedBy={raisedBy}
          onRetry={handleRetry}
        />
      );
    }

    if (currentState === "no_permission") {
      if (surface === "list") {
        return (
          <NoPermissionState
            size="page"
            headingLevel={headingLevel}
            title="You don't have access to Vulto Studio tasks"
            description="Ask a workspace admin or the project owner to grant you access."
            action={
              onCreate ? { label: "Request access", onAction: handleCreate } : undefined
            }
          />
        );
      }
      if (surface === "board") {
        return (
          <NoPermissionState
            size="page"
            headingLevel={headingLevel}
            title="You don't have access to this board"
            description="Ask a project manager to add you to the Vulto Studio board."
            action={
              onCreate ? { label: "Request access", onAction: handleCreate } : undefined
            }
          />
        );
      }
      return (
        <NoPermissionState
          size="inline"
          title="Properties are restricted"
          description="Ask a workspace admin for viewer access."
          action={
            onCreate ? { label: "Request access", onAction: handleCreate } : undefined
          }
        />
      );
    }

    if (surface === "list") {
      return (
        <div ref={contentRef} role="group" aria-label={surfaceRegionLabel("list")}>
          <PopulatedList />
        </div>
      );
    }
    if (surface === "board") {
      return (
        <div ref={contentRef} role="group" aria-label={surfaceRegionLabel("board")}>
          <PopulatedBoard />
        </div>
      );
    }
    return (
      <div ref={contentRef} role="group" aria-label={surfaceRegionLabel("panel")}>
        <PopulatedPanelContent />
      </div>
    );
  };

  const frameStyle: CSSProperties = {
    ...local.frame,
    ...(surface === "board" ? local.framePadded : undefined),
    ...(narrow ? local.narrowFrame : undefined),
  };

  const renderedSurface =
    surface === "panel" ? (
      <div style={narrow ? local.panelNarrowWrap : local.panelWrap}>
        <PanelStack>
          <PanelSection title="Project properties" headingLevel={headingLevel}>
            {renderSurfaceBody()}
          </PanelSection>
        </PanelStack>
      </div>
    ) : (
      <div style={frameStyle}>{renderSurfaceBody()}</div>
    );

  return (
    <div style={local.surfaceCard} dir={dir}>
      {showControls ? (
        <div style={local.controlsBar}>
          <Tabs
            aria-label={`${surfaceLabels[surface]} state`}
            tabs={tabs}
            selectedKey={currentState}
            onSelectionChange={(key) => {
              if (
                key === "populated" ||
                key === "loading" ||
                key === "empty" ||
                key === "error" ||
                key === "no_permission"
              ) {
                updateState(key);
              }
            }}
          />
          {currentState === "empty" ? (
            <Switch
              isSelected={canCreate}
              onChange={(selected) => setCanCreateInternal(selected)}
            >
              Can create
            </Switch>
          ) : null}
        </div>
      ) : null}
      {renderedSurface}
    </div>
  );
}

export interface AllFourStatesShowcaseProps {
  defaultListState?: ViewState;
  defaultBoardState?: ViewState;
  defaultPanelState?: ViewState;
  narrow?: boolean;
  dir?: "ltr" | "rtl";
}

export function AllFourStatesShowcase({
  defaultListState = "populated",
  defaultBoardState = "populated",
  defaultPanelState = "populated",
  narrow = false,
  dir,
}: AllFourStatesShowcaseProps) {
  return (
    <div style={local.stack} dir={dir}>
      <SpecimenRow label="List (GroupedList)">
        <FourStatesSurface
          surface="list"
          defaultState={defaultListState}
          showControls
          narrow={narrow}
          dir={dir}
        />
      </SpecimenRow>
      <SpecimenRow label="Board (Board)">
        <FourStatesSurface
          surface="board"
          defaultState={defaultBoardState}
          showControls
          narrow={narrow}
          dir={dir}
        />
      </SpecimenRow>
      <SpecimenRow label="Panel (PanelSection)">
        <FourStatesSurface
          surface="panel"
          defaultState={defaultPanelState}
          showControls
          narrow={narrow}
          dir={dir}
        />
      </SpecimenRow>
    </div>
  );
}

export function FourStatesPage() {
  return (
    <UsagePage
      title="Four states"
      summary="Loading, empty, error, no permission and populated states composed across list, board and panel surfaces using LoadingState, EmptyState, ErrorState and NoPermissionState with Vulto Studio fixtures (ENG-006 §6, §7, §8, §19.4, §19.5, §20.4)."
      links="ENG-006 §6, §7, §8, §19.4, §19.5, §19.7, §20.4 · ADR-013 · PLT-83 · PLT-96 · PLT-108"
      purposeNote="Switch any surface between Populated, Loading, Empty, Error and No permission using the tabs below. In Empty, toggle 'Can create' to compare the actionable and read-only permission variants. In Error, the first Retry fails (triggering role='alert' while keeping focus on Retry) and the second succeeds (moving focus to the loaded content)."
      purpose={<AllFourStatesShowcase />}
      anatomy={[
        [
          "Populated",
          "Baseline working surface (GroupedList, Board, or PanelSection with PropertyList) rendered with Vulto Studio fixtures and a focusable recovery region.",
        ],
        [
          "Loading",
          "LoadingState with skeleton rows (shape='list') for lists and boards, and a spinner (shape='spinner') for small panel areas. Announces once politely via the persistent status region.",
        ],
        [
          "Empty",
          "EmptyState with icon, title, one-line description and a primary action when the user can create items; omits the button and explains who can grant access when they cannot (ENG-006 §7).",
        ],
        [
          "Error",
          "ErrorState with Retry and optional Technical details disclosure. No live role on initial page load; role='alert' only when raised by user action or a failed retry (ENG-006 §19.5).",
        ],
        [
          "No permission",
          "NoPermissionState with Lock icon, title (what cannot be seen), description (who to ask), and optional Request access action. No Retry button; static content announced once via the persistent status region (ENG-006 §7, §20.4).",
        ],
      ]}
      variantsNote="All three surfaces in their read-only empty state (no create permission), narrow container widths, and right-to-left layout."
      variants={
        <div style={local.stack}>
          <SpecimenRow label="Empty without create permission (List)">
            <FourStatesSurface surface="list" state="empty" canCreate={false} />
          </SpecimenRow>
          <SpecimenRow label="Empty without create permission (Panel)">
            <FourStatesSurface surface="panel" state="empty" canCreate={false} />
          </SpecimenRow>
          <SpecimenRow label="Narrow width (List — Error)">
            <FourStatesSurface surface="list" state="error" narrow />
          </SpecimenRow>
          <SpecimenRow label="Right to left (Panel — Populated)">
            <FourStatesSurface surface="panel" state="populated" dir="rtl" />
          </SpecimenRow>
        </div>
      }
      statesNote="Every surface shares the same four-state contract: polite loading announcement, actionable or read-only empty state, retryable error state with focus preservation, and populated baseline."
      states={
        <div style={local.stack}>
          <SpecimenRow label="List — Loading">
            <FourStatesSurface surface="list" state="loading" />
          </SpecimenRow>
          <SpecimenRow label="Board — Empty">
            <FourStatesSurface surface="board" state="empty" canCreate />
          </SpecimenRow>
          <SpecimenRow label="Panel — Error">
            <FourStatesSurface surface="panel" state="error" />
          </SpecimenRow>
          <SpecimenRow label="List — No permission">
            <FourStatesSurface surface="list" state="no_permission" />
          </SpecimenRow>
        </div>
      }
      keyboard={[
        [
          "Tab / Shift + Tab",
          "Moves between the state tabs, Retry or primary empty action, Technical details disclosure, and populated surface controls.",
        ],
        [
          "Arrow Left / Arrow Right",
          "Switches between Populated, Loading, Empty and Error tabs (mirrored automatically in RTL) and moves across Board columns.",
        ],
        [
          "Arrow Up / Arrow Down",
          "Moves across GroupedList bands and rows or Board cards within a column.",
        ],
        [
          "Enter / Space",
          "Activates Retry (keeping focus on Retry if it fails, or moving focus to the loaded surface if it succeeds), activates the EmptyState primary action (moving focus to the populated surface), and toggles Technical details.",
        ],
      ]}
      accessibility={[
        "Loading uses the single persistent polite live region (role='status', aria-live='polite') to announce 'Loading <thing>' once while marking the drawing aria-hidden='true' inside aria-busy='true'.",
        "Error sets role='alert' only when raised by a user action or a failed retry, never on initial page load (ENG-006 §19.5).",
        "Focus is never lost when a state component unmounts: successful Retry moves focus via ErrorState's focusAfterRetryRef, and EmptyState creation moves focus to the populated surface region.",
        "Users without create permission see no disabled create button; the button is hidden and the description explains who can grant or add items (ENG-006 §7).",
        "Skeleton pulses and spinner rotation respect prefers-reduced-motion.",
      ]}
      doItems={[
        "Keep ErrorState mounted with isPending while Retry runs so focus stays on the Retry button if the retry fails.",
        "Use skeleton rows for lists and boards, and reserve the spinner for small panel areas (ENG-006 §19.4).",
        "Hide the EmptyState create action when the user lacks permission rather than rendering a disabled button (ENG-006 §7).",
      ]}
      dontItems={[
        "Do not put role='alert' on an error that arrived with the initial page load.",
        "Do not let focus fall back to document.body when Retry or an EmptyState action replaces the state block with populated content.",
        "Do not mount multiple live-region announcers for one loading surface.",
      ]}
      stylesheets={[
        stylesheetOf("LoadingState"),
        stylesheetOf("Skeleton"),
        stylesheetOf("Spinner"),
        stylesheetOf("EmptyState"),
        stylesheetOf("ErrorState"),
        stylesheetOf("NoPermissionState"),
        stylesheetOf("StateBlock"),
        stylesheetOf("GroupedList"),
        stylesheetOf("Board"),
        stylesheetOf("PanelSection"),
        stylesheetOf("PropertyRow"),
        stylesheetOf("Tabs"),
      ]}
    />
  );
}
