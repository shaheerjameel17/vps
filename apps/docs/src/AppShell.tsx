// Patterns / App shell (Linear ENG-006 §7, §14.2, §14.5, §15.3, §19.2, §19.5, §19.7; PLT-50).
import {
  AppShell,
  Button,
  color,
  GroupBand,
  IconButton,
  Link,
  List,
  ListRow,
  PageHeader,
  Plus,
  PriorityIcon,
  radius,
  size,
  space,
  TaskStatusIcon,
  type AppShellSidebarMode,
  type Key,
} from "@vps/ui";
import { useState, type ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";
import { hairline } from "./foundation-page";
import {
  pageHeaderMenuItems,
  pageHeaderTabActions,
  projectBreadcrumb,
  projectTabs,
} from "./PageHeader";
import { LiveVpsSidebar } from "./Sidebar";

export function ShellFrame({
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
        blockSize: size.overlay["dialog-md"],
        inlineSize: narrow ? size.overlay["dialog-md"] : "100%",
        maxInlineSize: "100%",
        border: hairline,
        borderRadius: radius.card,
        overflow: "hidden",
        background: color.bg.canvas,
      }}
    >
      {children}
    </div>
  );
}

const sampleTasks = [
  {
    id: "del-142",
    key: "DEL-142",
    title: "Finalise database migration checklist",
    status: "in_progress" as const,
    priority: "high" as const,
    meta: "14 Dec",
  },
  {
    id: "del-148",
    key: "DEL-148",
    title: "Review client sign-off deck with delivery lead",
    status: "in_review" as const,
    priority: "medium" as const,
    meta: "16 Dec",
  },
  {
    id: "del-151",
    key: "DEL-151",
    title: "Confirm production cutover window",
    status: "todo" as const,
    priority: "urgent" as const,
    meta: "18 Dec",
  },
];

export function RealisticAppShell({
  sidebarMode = "auto",
  mobileBar,
  onMenuAction,
  onFavouriteChange,
  onTabSelectionChange,
}: {
  sidebarMode?: AppShellSidebarMode;
  mobileBar?: ReactNode;
  onMenuAction?: (key: Key) => void;
  onFavouriteChange?: (isFavourite: boolean) => void;
  onTabSelectionChange?: (key: Key) => void;
}) {
  const [favourite, setFavourite] = useState(false);
  const [selectedTab, setSelectedTab] = useState<Key>("tasks");

  return (
    <AppShell
      sidebarMode={sidebarMode}
      mobileBar={mobileBar}
      mainLabel="Q4 Platform Audit"
      sidebar={<LiveVpsSidebar onSearch={() => {}} onNew={() => {}} />}
      header={
        <PageHeader
          breadcrumb={projectBreadcrumb}
          isFavourite={favourite}
          onFavouriteChange={(next) => {
            setFavourite(next);
            onFavouriteChange?.(next);
          }}
          menu={pageHeaderMenuItems}
          onMenuAction={onMenuAction}
          actions={
            <>
              <IconButton icon={Link} label="Copy link" variant="ghost" size="sm" />
              <Button variant="primary" size="sm" iconStart={Plus}>
                New task
              </Button>
            </>
          }
          tabs={projectTabs}
          selectedTabKey={selectedTab}
          onTabSelectionChange={(next) => {
            setSelectedTab(next);
            onTabSelectionChange?.(next);
          }}
          tabBarActions={pageHeaderTabActions}
        />
      }
    >
      <List aria-label="Project tasks">
        <GroupBand label="In progress" count={sampleTasks.length}>
          {sampleTasks.map((task) => (
            <ListRow
              key={task.id}
              id={task.id}
              title={task.title}
              leading={
                <>
                  <PriorityIcon priority={task.priority} />
                  <TaskStatusIcon status={task.status} />
                </>
              }
              trailing={<span>{task.meta}</span>}
            />
          ))}
        </GroupBand>
      </List>
    </AppShell>
  );
}

function InteractiveShellDemo() {
  const [mode, setMode] = useState<AppShellSidebarMode>("docked");
  return (
    <div style={{ display: "grid", gap: space["12"], width: "100%" }}>
      <div style={{ display: "flex", gap: space["8"], alignItems: "center" }}>
        <Button
          size="sm"
          variant={mode === "docked" ? "primary" : "secondary"}
          onPress={() => setMode("docked")}
        >
          Docked sidebar
        </Button>
        <Button
          size="sm"
          variant={mode === "overlay" ? "primary" : "secondary"}
          onPress={() => setMode("overlay")}
        >
          Collapsed overlay
        </Button>
      </div>
      <ShellFrame narrow={mode === "overlay"}>
        <RealisticAppShell sidebarMode={mode} />
      </ShellFrame>
    </div>
  );
}

export function AppShellPage() {
  return (
    <UsagePage
      outerLandmark={false}
      title="App shell"
      summary="Outer application frame: a skip-to-content link, the sidebar navigation on bg.canvas, and an inset content panel 8 px from the window edges (radius 14, border.subtle hairline, elevation 1)."
      links="ENG-006 §7, §14.2, §14.5, §15.3, §19.2, §19.5, §19.7 · ADR-013 · PLT-50"
      purposeNote="Assembles Sidebar (with SidebarSwitcher), PageHeader and the main content area into one landmark-complete frame. Toggle between Docked and Collapsed overlay below to inspect both responsive states."
      purpose={<InteractiveShellDemo />}
      anatomy={[
        [
          "Skip-to-content link",
          "First focusable element in the DOM; visually hidden until focused, then floats as a pill at inline-start and moves focus straight to <main>.",
        ],
        [
          "Sidebar slot",
          "Renders Sidebar (a <nav> landmark on bg.canvas) at size.nav.sidebar (240 px) on wide viewports.",
        ],
        [
          "Inset content panel",
          "Working sheet on bg.surface, inset space.8 from top, inline-end and bottom beside the sidebar (and inline-start too when collapsed), with radius.panel (14 px), border.subtle hairline and elevation.1.",
        ],
        [
          "Header slot",
          "Optional PageHeader running edge to edge at the top of the inset panel as a sibling of <main> so <header> keeps top-level banner semantics.",
        ],
        [
          "Main content",
          "<main tabIndex={-1}> inset space.8 from panel edges and space.8 below the tab bar (§15.3), scrolling independently.",
        ],
        [
          "Overlay sidebar drawer",
          "Below size.nav.sidebar + size.overlay.dialog-md (800 px), the sidebar collapses into a modal drawer over bg.scrim with a close button, Escape dismissal and focus trap.",
        ],
        [
          "Mobile bar",
          "Optional MobileBar under the panel while the shell is 640 px wide or less (§23.1). See Components / Mobile bar.",
        ],
      ]}
      variantsNote="Inspect full-bleed variants in the dedicated stories: App shell with page header, Overlay sidebar, and RTL layout."
      variants={
        <p style={{ margin: 0, color: color.text.secondary }}>
          <strong>Docked (default on wide viewports):</strong> sidebar sits beside the
          inset panel on bg.canvas. <strong>Overlay (narrow viewports):</strong> sidebar
          collapses into a modal drawer opened by the PanelLeft button in PageHeader (or
          AppShellSidebarToggle).
        </p>
      }
      statesNote="Responds automatically to container width via ResizeObserver, works in Light and Dark themes and Comfortable and Compact densities, and mirrors cleanly in RTL."
      states={
        <p style={{ margin: 0, color: color.text.secondary }}>
          In Dark theme, elevation.1 shadow is transparent so border.subtle and the
          canvas-to-surface step carry the panel edge (§14.2). Opening the overlay drawer
          registers a modal layer so any open menus or popovers behind it close (§19.4).
        </p>
      }
      keyboard={[
        [
          "Tab (first stop)",
          "Focuses the skip-to-content link; Enter jumps directly to <main>.",
        ],
        [
          "Tab",
          "Moves in document order: skip link -> sidebar -> page header -> main content.",
        ],
        [
          "Enter / Space (narrow)",
          "Opens the collapsed sidebar overlay drawer from the header toggle button.",
        ],
        [
          "Escape (overlay open)",
          "Closes the sidebar overlay drawer and returns focus to the toggle button.",
        ],
      ]}
      accessibility={[
        "Landmarks: <nav> (via Sidebar), <header> (via PageHeader outside <main>), and <main> (for page content).",
        "Skip-to-content link is always the first focusable element and moves focus programmatically to <main>.",
        "Focus order follows visual reading order: sidebar -> header -> content.",
        "Modal sidebar drawer traps focus, dismisses on Escape or scrim press, and returns focus to its trigger.",
        "All layout spacing, borders and insets use CSS logical properties for RTL support.",
      ]}
      doItems={[
        "Pass Sidebar (with SidebarSwitcher) to the sidebar prop and PageHeader to the header prop.",
        "Provide a clear mainLabel when the main area does not render an immediate heading.",
        "Let PageHeader render the collapsed sidebar toggle automatically, or place AppShellSidebarToggle in a custom header.",
      ]}
      dontItems={[
        "Do not nest another <main> element inside AppShell children.",
        "Do not place PageHeader inside children when you want the header to run edge to edge above the 8 px content inset.",
      ]}
      stylesheets={[
        stylesheetOf("AppShell"),
        stylesheetOf("PageHeader"),
        stylesheetOf("Sidebar"),
      ]}
    />
  );
}
