// Patterns / Page header (Linear ENG-006 §13.4, §14.4, §14.5, §15.3, §16, §19.7; PLT-50).
import {
  Activity,
  Button,
  ChartColumn,
  color,
  Copy,
  FolderKanban,
  IconButton,
  Link,
  ListFilter,
  ListTodo,
  MenuItem,
  MenuSeparator,
  PageHeader,
  PanelRight,
  Pencil,
  Plus,
  radius,
  SlidersHorizontal,
  space,
  Trash2,
  type Key,
  type PageHeaderBreadcrumbItem,
  type TabItem,
} from "@vps/ui";
import { useState, type ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { hairline } from "./foundation-page";

export const projectBreadcrumb: readonly PageHeaderBreadcrumbItem[] = [
  { id: "clients", label: "Clients", href: "#/clients" },
  { id: "harbour", label: "Harbour Logistics", href: "#/clients/harbour" },
  { id: "audit", label: "Q4 Platform Audit" },
];

export const projectTabs: readonly TabItem[] = [
  { id: "overview", label: "Overview", icon: FolderKanban },
  { id: "tasks", label: "Tasks", icon: ListTodo, count: 14 },
  { id: "activity", label: "Activity", icon: Activity },
];

export const pageHeaderMenuItems = (
  <>
    <MenuItem id="rename" icon={Pencil}>
      Rename project
    </MenuItem>
    <MenuItem id="copy-link" icon={Link} shortcut="Mod+Shift+C">
      Copy link
    </MenuItem>
    <MenuItem id="duplicate" icon={Copy}>
      Duplicate
    </MenuItem>
    <MenuSeparator />
    <MenuItem id="delete" icon={Trash2} isDanger>
      Delete project
    </MenuItem>
  </>
);

export const pageHeaderTabActions = (
  <>
    <IconButton icon={ListFilter} label="Filter" variant="secondary" size="sm" />
    <IconButton
      icon={SlidersHorizontal}
      label="Display options"
      variant="secondary"
      size="sm"
    />
    <IconButton icon={ChartColumn} label="Insights" variant="secondary" size="sm" />
    <IconButton
      icon={PanelRight}
      label="Properties panel"
      variant="secondary"
      size="sm"
    />
  </>
);

export function HeaderFrame({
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
      <div
        style={{
          padding: space["8"],
          color: color.text.muted,
          background: color.bg.surface,
        }}
      >
        Page body starts 8 px below the tab bar and is inset 8 px from the panel edge.
      </div>
    </div>
  );
}

export function LivePageHeader({
  withTabs = true,
  withFavourite = true,
  withMenu = true,
  withActions = true,
  breadcrumb = projectBreadcrumb,
  breadcrumbLabel,
  onMenuAction,
}: {
  withTabs?: boolean;
  withFavourite?: boolean;
  withMenu?: boolean;
  withActions?: boolean;
  breadcrumb?: readonly PageHeaderBreadcrumbItem[];
  breadcrumbLabel?: string;
  onMenuAction?: (key: Key) => void;
}) {
  const [favourite, setFavourite] = useState(false);
  const [tab, setTab] = useState<Key>("tasks");
  return (
    <PageHeader
      breadcrumb={breadcrumb}
      breadcrumbLabel={breadcrumbLabel}
      isFavourite={withFavourite ? favourite : undefined}
      onFavouriteChange={withFavourite ? setFavourite : undefined}
      menu={withMenu ? pageHeaderMenuItems : undefined}
      onMenuAction={onMenuAction}
      actions={
        withActions ? (
          <>
            <IconButton icon={Link} label="Copy link" variant="ghost" size="sm" />
            <Button variant="primary" size="sm" iconStart={Plus}>
              New task
            </Button>
          </>
        ) : undefined
      }
      tabs={withTabs ? projectTabs : undefined}
      selectedTabKey={withTabs ? tab : undefined}
      onTabSelectionChange={withTabs ? setTab : undefined}
      tabBarActions={withTabs ? pageHeaderTabActions : undefined}
    />
  );
}

export function PageHeaderPage() {
  return (
    <UsagePage
      title="Page header"
      summary="Two-bar header running edge to edge at the top of the inset content panel: a 44 px top bar with a bottom hairline, and an optional pill tab bar below it with no hairline."
      links="ENG-006 §13.4, §14.4, §14.5, §15.3, §16, §19.2, §19.7 · ADR-013 · PLT-50"
      purposeNote="Assembled from the C03 Tabs, Menu, IconButton, Button and Tooltip components, plus a labelled breadcrumb nav and a pressed-state favourite toggle."
      purpose={
        <HeaderFrame>
          <LivePageHeader breadcrumbLabel="Example breadcrumb" />
        </HeaderFrame>
      }
      anatomy={[
        [
          "Top bar",
          "44 px tall in both densities (size.touch), padded 20 px inline-start and 8 px inline-end, with a 1 px border.subtle bottom hairline.",
        ],
        [
          "Collapsed sidebar toggle",
          "Appears automatically at inline-start when the header is inside a narrow AppShell whose sidebar collapsed into an overlay drawer.",
        ],
        [
          "Breadcrumb nav",
          "Labelled nav landmark with ancestor links in text.muted, ChevronRight separators (mirrored in RTL), and the current item last with aria-current='page' in type.body-strong.",
        ],
        [
          "Favourite toggle",
          "Ghost circle ToggleButton with aria-pressed and a Star icon that fills with color.status.attention.icon when active (shape plus colour).",
        ],
        [
          "Overflow menu",
          "Ghost circle IconButton (Ellipsis) opening a MenuTrigger for secondary page actions.",
        ],
        [
          "Actions",
          "Inline-end controls in the top bar: circle IconButtons for secondary actions and at most one primary Button (§16).",
        ],
        [
          "Tab bar",
          "Optional second bar below the top bar: size.tabbar (44 px Comfortable, 32 px Compact), padded 20 px inline-start and 8 px inline-end, with NO bottom hairline (§15.3). Holds pill Tabs on the start and circle IconButtons on the end.",
        ],
      ]}
      variantsNote="Top bar with pill tab bar (Project, Client, Person pages) and top bar only (Task, Deliverable, Change order pages)."
      variants={
        <>
          <SpecimenRow label="Two bars (tabs)">
            <HeaderFrame>
              <LivePageHeader breadcrumbLabel="Two-bar breadcrumb" />
            </HeaderFrame>
          </SpecimenRow>
          <SpecimenRow label="Top bar only">
            <HeaderFrame>
              <LivePageHeader
                withTabs={false}
                breadcrumbLabel="Top-bar-only breadcrumb"
                breadcrumb={[
                  { id: "audit", label: "Q4 Platform Audit", href: "#/projects/audit" },
                  { id: "task", label: "DEL-142 Finalise migration checklist" },
                ]}
              />
            </HeaderFrame>
          </SpecimenRow>
          <SpecimenRow label="Minimal (no star or menu)">
            <HeaderFrame>
              <LivePageHeader
                withTabs={false}
                withFavourite={false}
                withMenu={false}
                breadcrumbLabel="Minimal breadcrumb"
                breadcrumb={[{ id: "inbox", label: "Inbox" }]}
              />
            </HeaderFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Long ancestor trails truncate cleanly while keeping the current page readable; RTL mirrors padding and breadcrumb separators via logical CSS properties."
      states={
        <>
          <SpecimenRow label="Favourited">
            <HeaderFrame>
              <PageHeader
                breadcrumb={projectBreadcrumb}
                breadcrumbLabel="Favourited breadcrumb"
                defaultFavourite
                menu={pageHeaderMenuItems}
                tabs={projectTabs}
                defaultSelectedTabKey="overview"
              />
            </HeaderFrame>
          </SpecimenRow>
          <SpecimenRow label="Long breadcrumb">
            <HeaderFrame>
              <PageHeader
                breadcrumbLabel="Long breadcrumb"
                breadcrumb={[
                  { id: "org", label: "Vulto Professional Services", href: "#/org" },
                  {
                    id: "client",
                    label: "Northwind Global Logistics and Maritime Holdings",
                    href: "#/clients/northwind",
                  },
                  {
                    id: "project",
                    label: "Multi-Region ERP Consolidation Programme Phase Two",
                    href: "#/projects/erp",
                  },
                  { id: "current", label: "DEL-208 Architecture sign-off" },
                ]}
                defaultFavourite={false}
              />
            </HeaderFrame>
          </SpecimenRow>
          <SpecimenRow label="Right-to-left (RTL)">
            <HeaderFrame dir="rtl">
              <PageHeader
                breadcrumbLabel="RTL breadcrumb"
                breadcrumb={[
                  { id: "clients", label: "Clients", href: "#/clients" },
                  { id: "audit", label: "Q4 Platform Audit" },
                ]}
                defaultFavourite
                tabs={projectTabs}
                defaultSelectedTabKey="tasks"
              />
            </HeaderFrame>
          </SpecimenRow>
        </>
      }
      keyboard={[
        [
          "Tab / Shift+Tab",
          "Moves through breadcrumb links, favourite toggle, overflow menu, top-bar actions, active pill tab and tab-bar actions.",
        ],
        ["Enter", "Follows a focused ancestor breadcrumb link."],
        [
          "Enter / Space",
          "Toggles the favourite button (updates aria-pressed) or opens the overflow menu.",
        ],
        [
          "Arrow Left / Right",
          "Moves between pill tabs in the tab bar (roving tabindex).",
        ],
        [
          "Escape",
          "Closes the open overflow menu and returns focus to the trigger button.",
        ],
      ]}
      accessibility={[
        "Root renders a <header> element. When placed in AppShell's header slot (sibling of <main>), it acts as the page's top-level banner landmark.",
        "Breadcrumb is a <nav aria-label='Breadcrumb'> with aria-current='page' on the final item.",
        "Favourite toggle uses React Aria ToggleButton with a stable accessible name and aria-pressed state; active state fills the star glyph so colour is never the only signal (§8).",
        "All layout spacing and borders use CSS logical properties and the chevron mirrors in RTL.",
      ]}
      doItems={[
        "Keep at most one primary text Button in top-bar actions; use circle IconButtons with tooltips for secondary actions (§16).",
        "Place view controls (filter, display options, insights, PanelToggle) in tabBarActions rather than a boxed filter bar.",
        "Pass tabs without panel content when the page swaps its own body below the header.",
      ]}
      dontItems={[
        "Do not add a bottom hairline to the tab bar; only the 44 px top bar carries a hairline (§15.3).",
        "Do not put large display headings inside the top bar; the top bar title is type.body-strong and large headings live in the page body (§14.4).",
      ]}
      stylesheets={[
        stylesheetOf("PageHeader"),
        stylesheetOf("Tabs"),
        stylesheetOf("Button"),
        stylesheetOf("Menu"),
      ]}
    />
  );
}
