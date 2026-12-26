// Components / Sidebar (PLT-65). The usage page, the state matrices and the realistic
// "VPS sidebar" the stories share.
import {
  Building2,
  Calendar,
  CalendarRange,
  ChartColumn,
  color,
  Copy,
  FolderKanban,
  Inbox,
  ListTodo,
  MenuItem,
  MenuSection,
  MenuSeparator,
  Package,
  Plus,
  radius,
  Settings,
  Sidebar,
  SidebarItem,
  SidebarSection,
  SidebarSubItem,
  SidebarSwitcher,
  size,
  Timer,
  Users,
  Wallet,
} from "@vps/ui";
import { type PropsWithChildren, useSyncExternalStore } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";
import { hairline } from "./foundation-page";

/** The sidebar is as tall as the window; the docs give it a height so its body can scroll. */
export function SidebarFrame({
  children,
  height = size.overlay["dialog-lg"],
}: PropsWithChildren<{ height?: string }>) {
  return (
    <div
      style={{
        display: "flex",
        blockSize: height,
        inlineSize: size.nav.sidebar,
        maxInlineSize: "100%",
        border: hairline,
        borderRadius: radius.card,
        background: color.bg.canvas,
        overflow: "hidden",
      }}
    >
      {children}
    </div>
  );
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const currentHash = () => window.location.hash;

/** The hash is the router here: an item is current when its href is the page's hash. */
export function useCurrentHash(fallback: string): string {
  return useSyncExternalStore(subscribe, currentHash, () => "") || fallback;
}

const switcherMenu = (
  <>
    <MenuSection title="Workspace">
      <MenuItem id="vulto" icon={Building2}>
        Vulto Professional Services
      </MenuItem>
      <MenuItem id="copy" icon={Copy}>
        Copy workspace link
      </MenuItem>
    </MenuSection>
    <MenuSeparator />
    <MenuItem id="settings" icon={Settings}>
      Workspace settings
    </MenuItem>
  </>
);

export interface VpsSidebarProps {
  /** The href of the current page. */
  current?: string;
  /** Hands the sections' collapsed state to the page (controlled). */
  financeOpen?: boolean;
  onFinanceOpenChange?: (open: boolean) => void;
  onNewProject?: () => void;
  /** Adds the switcher's search button: the page opens the command palette. */
  onSearch?: () => void;
  /** Adds the switcher's "new" button. */
  onNew?: () => void;
}

/**
 * The sidebar of the VPS app, with fictional data: two personal items, People & Capacity,
 * Delivery with a nested level, and a Finance section that starts collapsed.
 */
export function VpsSidebar({
  current = "#/planner",
  financeOpen,
  onFinanceOpenChange,
  onNewProject,
  onSearch,
  onNew,
}: VpsSidebarProps) {
  const here = (href: string) => current === href;
  return (
    <Sidebar
      aria-label="Primary"
      header={
        <SidebarSwitcher
          label="Vulto Professional Services"
          mark="VP"
          onSearch={onSearch}
          onNew={onNew}
        >
          {switcherMenu}
        </SidebarSwitcher>
      }
    >
      <SidebarItem
        href="#/inbox"
        label="Inbox"
        icon={Inbox}
        count={3}
        isCurrent={here("#/inbox")}
      />
      <SidebarItem
        href="#/my-tasks"
        label="My tasks"
        icon={ListTodo}
        count={8}
        isCurrent={here("#/my-tasks")}
      />
      <SidebarSection title="People & Capacity">
        <SidebarItem
          href="#/planner"
          label="Planner"
          icon={CalendarRange}
          isCurrent={here("#/planner")}
        />
        <SidebarItem
          href="#/people"
          label="People"
          icon={Users}
          count={42}
          isCurrent={here("#/people")}
        />
        <SidebarItem
          href="#/capacity"
          label="Capacity"
          icon={ChartColumn}
          isCurrent={here("#/capacity")}
        />
        <SidebarItem
          href="#/timesheets"
          label="Timesheets"
          icon={Timer}
          count={5}
          isCurrent={here("#/timesheets")}
        />
      </SidebarSection>
      <SidebarSection title="Delivery">
        <SidebarItem
          href="#/projects"
          label="Projects"
          icon={FolderKanban}
          count={17}
          isCurrent={here("#/projects")}
          action={{ icon: Plus, label: "New project", onAction: () => onNewProject?.() }}
        >
          <SidebarSubItem
            href="#/projects/northwind"
            label="Northwind finance transformation"
            icon={FolderKanban}
            isCurrent={here("#/projects/northwind")}
          />
          <SidebarSubItem
            href="#/projects/harbour"
            label="Harbour audit"
            icon={FolderKanban}
            isCurrent={here("#/projects/harbour")}
          />
        </SidebarItem>
        <SidebarItem
          href="#/deliverables"
          label="Deliverables"
          icon={Package}
          count={64}
          isCurrent={here("#/deliverables")}
        />
        <SidebarItem
          href="#/change-orders"
          label="Change orders"
          icon={Calendar}
          count={2}
          isCurrent={here("#/change-orders")}
        />
      </SidebarSection>
      <SidebarSection
        title="Finance"
        defaultExpanded={financeOpen === undefined ? false : undefined}
        isExpanded={financeOpen}
        onExpandedChange={onFinanceOpenChange}
      >
        <SidebarItem
          href="#/budget"
          label="Budget"
          icon={Wallet}
          isCurrent={here("#/budget")}
        />
      </SidebarSection>
    </Sidebar>
  );
}

/** The sidebar of the VPS app, following the page's hash as a router would. */
export function LiveVpsSidebar(props: Omit<VpsSidebarProps, "current">) {
  const current = useCurrentHash("#/planner");
  return <VpsSidebar {...props} current={current} />;
}

const itemRows = [
  "item",
  "item with count",
  "current",
  "current with count",
  "nested",
  "long label",
] as const;

const longLabel = "Northwind finance transformation programme, phase two";

function itemCell(name: string, state: MatrixState) {
  const current = name.startsWith("current");
  const count = name.includes("count") ? 12 : undefined;
  const label = name === "long label" ? longLabel : "Planner";
  const item = (
    <SidebarItem
      href="#/specimen"
      label={label}
      icon={CalendarRange}
      count={count}
      isCurrent={current}
    />
  );
  return (
    <SidebarFrame height="auto">
      <Sidebar aria-label={`States: ${name}, ${state}`}>
        {name === "nested" ? (
          <SidebarItem href="#/specimen" label="Projects" icon={FolderKanban}>
            <SidebarSubItem
              href="#/specimen-child"
              label="Harbour audit"
              icon={FolderKanban}
            />
          </SidebarItem>
        ) : (
          item
        )}
      </Sidebar>
    </SidebarFrame>
  );
}

const sidebarStates = ["default", "hover", "pressed", "focus-visible"] as const;

export function SidebarItemStateMatrix() {
  return (
    <StateMatrix
      label="Sidebar item states"
      rows={itemRows}
      rowHeading="Item"
      states={sidebarStates}
      target="a"
      render={itemCell}
    />
  );
}

const headerRows = [
  "section open",
  "section closed",
  "switcher",
  "switcher with search and new",
] as const;

function headerCell(name: string, state: MatrixState) {
  if (name.startsWith("switcher")) {
    const buttons = name.endsWith("new");
    return (
      <SidebarFrame height="auto">
        <Sidebar
          aria-label={`States: ${name}, ${state}`}
          header={
            <SidebarSwitcher
              label="Vulto Professional Services"
              mark="VP"
              onSearch={buttons ? () => undefined : undefined}
              onNew={buttons ? () => undefined : undefined}
            >
              {switcherMenu}
            </SidebarSwitcher>
          }
        >
          {null}
        </Sidebar>
      </SidebarFrame>
    );
  }
  return (
    <SidebarFrame height="auto">
      <Sidebar aria-label={`States: ${name}, ${state}`}>
        <SidebarSection title="Delivery" defaultExpanded={name === "section open"}>
          <SidebarItem href="#/specimen" label="Projects" icon={FolderKanban} />
        </SidebarSection>
      </Sidebar>
    </SidebarFrame>
  );
}

export function SidebarHeaderStateMatrix() {
  return (
    <StateMatrix
      label="Sidebar section and switcher states"
      rows={headerRows}
      rowHeading="Part"
      states={sidebarStates}
      target="button"
      render={headerCell}
    />
  );
}

export function SidebarPage() {
  return (
    <UsagePage
      title="Sidebar"
      summary="The app's navigation: a switcher row at the top, then items and sections that collapse. The current item is neutral, never the accent. It is a navigation landmark, so a screen reader can jump to it."
      links="Linear ENG-006 §5, §6, §8, §13.4, §14.5, §15.1, §16 item 1 · ADR-013 · PLT-65"
      purposeNote="Use the sidebar for the places a person goes in the app, not for actions on the page they are on. Open the VPS sidebar story for the full composition, in either theme and either density."
      purpose={
        <SidebarFrame>
          <VpsSidebar />
        </SidebarFrame>
      }
      anatomy={[
        [
          "Sidebar",
          "A nav landmark with an accessible name, size.nav.sidebar wide, on the canvas. The body scrolls; the switcher stays put.",
        ],
        [
          "Switcher",
          "A row at the top: a mark (bg.pressed with primary text and no border, §22.3), the workspace or product name and a chevron. It opens a menu.",
        ],
        [
          "Search and new buttons",
          "Optional, after the switcher's name (§14.5): a ghost circle search button that opens the command palette, and a quiet circle new button. Each has a name and a tooltip with keycaps, Mod+K and C.",
        ],
        [
          "Item",
          "A link at size.nav.item tall (30 Comfortable, 28 Compact): a 16 px icon, a 13 px label, and an optional count in muted text.",
        ],
        [
          "Current item",
          "aria-current page, on a neutral bg.pressed fill with primary text and no visible outline (§22.1). No accent.",
        ],
        [
          "Section",
          "A muted 12 px label with a chevron. It collapses and expands its items, and it can be controlled or uncontrolled. It starts 12 px further from the group above it.",
        ],
        [
          "Nested item",
          "One level below an item, indented by space.20. A nested item cannot have items of its own.",
        ],
        [
          "Item action",
          "An optional ghost icon button at the end of the row. It shows on hover and when focus is inside the row, replaces the count while it is shown, and has a tooltip.",
        ],
      ]}
      variantsNote="Items with and without counts, a current item, a nested level, an action, and a label that is too long. A long label ends in an ellipsis; the title holds the whole label."
      variants={
        <>
          <SpecimenRow label="items">
            <SidebarFrame height="auto">
              <Sidebar aria-label="Items">
                <SidebarItem href="#/a" label="Inbox" icon={Inbox} count={3} />
                <SidebarItem href="#/b" label="My tasks" icon={ListTodo} isCurrent />
                <SidebarItem
                  href="#/c"
                  label={longLabel}
                  icon={FolderKanban}
                  count={17}
                  action={{ icon: Plus, label: "New project", onAction: () => undefined }}
                >
                  <SidebarSubItem href="#/d" label="Harbour audit" icon={FolderKanban} />
                </SidebarItem>
              </Sidebar>
            </SidebarFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Items in default, hover, pressed and focus-visible, current or not, with and without a count, nested, and with a long label; then a section label open and closed, and the switcher. Focus is a ring drawn inside the item, because the scrolling body clips anything outside it."
      states={
        <>
          <SidebarItemStateMatrix />
          <SidebarHeaderStateMatrix />
        </>
      }
      keyboard={[
        [
          "Tab",
          "Moves through the switcher, the section labels, the items and any item action, in the order they are on the page.",
        ],
        [
          "Enter",
          "On an item, follows the link. On the switcher, opens the menu. On a section label, collapses or expands it.",
        ],
        [
          "Space",
          "On a section label, collapses or expands it. On the switcher, opens the menu.",
        ],
        [
          "Command K, Control K",
          "Opens the command palette, which the search button opens too. The shell wires the shortcut with useCommandPaletteShortcut.",
        ],
        [
          "Arrow Down, Arrow Up",
          "In the switcher's menu, move between items. Escape closes the menu and returns focus to the switcher.",
        ],
      ]}
      accessibility={[
        "The sidebar is a nav landmark with a name, such as Primary. Items are links in lists, and the current one has aria-current page.",
        "The search and new buttons are icon buttons: each has an accessible name, and its tooltip adds the keycaps. They are reached by Tab after the switcher, and a press runs the same action as the shortcut.",
        "The current item has aria-current, a fill and primary text, with no visible outline: the accepted exception of §22.1. The outline returns with prefers-contrast: more and in forced colours.",
        "A section label is a button in a heading, with aria-expanded and aria-controls that point at its items.",
        "The chevron turns within motion.fast. With reduced motion nothing turns: the chevron is swapped for the one that points the right way.",
        "A count is part of the item's name, so a screen reader hears Inbox 3.",
        "A long label is cut with an ellipsis only on screen. The markup keeps the whole label, so the accessible name is not shortened, and the title shows it on hover.",
        "The item action is reachable by Tab: it is hidden until the row is hovered or has focus inside, not removed. It has a name and a tooltip. It is a shortcut: the page the item opens offers the same action.",
        "Text meets 4.5:1 and icons and the focus ring 3:1, in both themes and on the canvas, hover and pressed fills.",
        "Items are at least 44 px tall on touch screens, and the item action is always shown where there is no hover.",
      ]}
      doItems={[
        "Use items for places, and keep each label to one or two words in sentence case.",
        "Give every item an icon.",
        "Mark the page the user is on with isCurrent.",
        "Offer an item's action somewhere else as well, such as on the page it opens.",
      ]}
      dontItems={[
        "Use the accent colour for the current item: it is neutral (§13.3, §16).",
        "Nest more than one level.",
        "Put an action in the item action that nowhere else offers.",
        "Hide a section's items with CSS: use the section's own collapse.",
      ]}
      stylesheets={[stylesheetOf("Sidebar")]}
    />
  );
}
