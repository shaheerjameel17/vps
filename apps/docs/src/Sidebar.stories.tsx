import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  CircleHelp,
  FolderKanban,
  Inbox,
  ListTodo,
  MenuItem,
  Plus,
  Settings,
  Sidebar,
  SidebarItem,
  SidebarSection,
  SidebarSubItem,
  SidebarSwitcher,
  VultoProvider,
} from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { SidebarWithPalette } from "./CommandPalette";
import {
  LiveVpsSidebar,
  SidebarFrame,
  SidebarHeaderStateMatrix,
  SidebarItemStateMatrix,
  SidebarPage,
  VpsSidebar,
} from "./Sidebar";

const meta = {
  title: "Components/Sidebar",
  component: Sidebar,
  args: {
    "aria-label": "Primary",
    header: (
      <SidebarSwitcher label="Vulto Professional Services" mark="VP">
        <MenuItem id="settings">Workspace settings</MenuItem>
      </SidebarSwitcher>
    ),
    children: (
      <>
        <SidebarItem href="#/inbox" label="Inbox" icon={Inbox} count={3} />
        <SidebarItem href="#/my-tasks" label="My tasks" icon={ListTodo} isCurrent />
        <SidebarSection title="Delivery">
          <SidebarItem
            href="#/projects"
            label="Projects"
            icon={FolderKanban}
            count={17}
          />
        </SidebarSection>
      </>
    ),
  },
  argTypes: {
    "aria-label": { control: "text" },
    header: { control: false },
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <SidebarFrame>
          <Story />
        </SidebarFrame>
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

// A decorator of its own replaces the file's, so the platform is set again.
const noFrame = {
  decorators: [
    (Story: () => React.ReactElement) => (
      <VultoProvider platform="other">
        <Story />
      </VultoProvider>
    ),
  ],
};

export const Usage: Story = {
  ...noFrame,
  parameters: { layout: "fullscreen" },
  render: () => <SidebarPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
};

export const StateMatrix: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <>
      <SidebarItemStateMatrix />
      <SidebarHeaderStateMatrix />
    </>
  ),
};

/** People & Capacity and Delivery, counts, an active item, and a section that starts closed. */
export const VpsSidebarStory: Story = {
  name: "VPS sidebar",
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <SidebarFrame>
      <LiveVpsSidebar />
    </SidebarFrame>
  ),
};

/** The sections' open state held by the page: the label says what a click will do. */
export const Controlled: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: function Render() {
    const [open, setOpen] = useState(true);
    return (
      <>
        <SidebarFrame>
          <Sidebar aria-label="Controlled">
            <SidebarSection title="Delivery" isExpanded={open} onExpandedChange={setOpen}>
              <SidebarItem href="#/projects" label="Projects" icon={FolderKanban} />
            </SidebarSection>
          </Sidebar>
        </SidebarFrame>
        <p data-testid="state">The page holds the section {open ? "open" : "closed"}.</p>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const toggle = view.getByRole("button", { name: "Delivery" });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(view.getByTestId("state")).toHaveTextContent("closed.");
  },
};

/** Labels longer than the sidebar end in an ellipsis; the full label stays in the name. */
export const LongLabels: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom reports every scroll and client width as 0, so truncation cannot be measured.",
  },
  args: {
    "aria-label": "Long labels",
    children: (
      <SidebarItem
        href="#/long"
        label="Northwind finance transformation programme, phase two"
        icon={FolderKanban}
        count={17}
        action={{ icon: Plus, label: "New project", onAction: fn() }}
      >
        <SidebarSubItem
          href="#/long-child"
          label="Harbour audit: regulatory reporting and controls testing"
          icon={FolderKanban}
        />
      </SidebarItem>
    ),
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const full = "Northwind finance transformation programme, phase two";
    const link = view.getByRole("link", { name: `${full} 17` });
    const label = within(link).getByText(full);
    await expect(label).toHaveAttribute("title", full);
    await expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
    await expect(getComputedStyle(label).textOverflow).toBe("ellipsis");
    // The sub item is named by its whole label too.
    await expect(
      view.getByRole("link", {
        name: "Harbour audit: regulatory reporting and controls testing",
      }),
    ).toBeInTheDocument();
  },
};

/** Tab order, aria-current, section toggling with Enter and Space, and the item action. */
export const KeyboardWalkthrough: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <SidebarFrame>
      <VpsSidebar current="#/planner" onNewProject={fn()} />
    </SidebarFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await expect(view.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();

    // aria-current marks one item, and only one.
    const current = view
      .getAllByRole("link")
      .filter((link) => link.hasAttribute("aria-current"));
    await expect(current).toHaveLength(1);
    await expect(current[0]).toHaveAttribute("aria-current", "page");
    await expect(current[0]).toHaveAccessibleName("Planner");

    // Tab order: switcher, then the items and section labels in page order.
    const switcher = view.getByRole("button", { name: "Vulto Professional Services" });
    await userEvent.tab();
    await expect(switcher).toHaveFocus();
    await userEvent.tab();
    await expect(view.getByRole("link", { name: "Inbox 3" })).toHaveFocus();
    await userEvent.tab();
    await expect(view.getByRole("link", { name: "My tasks 8" })).toHaveFocus();
    await userEvent.tab();
    const people = view.getByRole("button", { name: "People & Capacity" });
    await expect(people).toHaveFocus();

    // Enter and Space toggle the section, and aria-expanded and aria-controls follow.
    await expect(people).toHaveAttribute("aria-expanded", "true");
    const panelId = people.getAttribute("aria-controls") ?? "";
    await expect(canvasElement.querySelector(`[id="${panelId}"]`)).not.toBeNull();
    await userEvent.keyboard("{Enter}");
    await expect(people).toHaveAttribute("aria-expanded", "false");
    await expect(view.queryByRole("link", { name: "Planner" })).not.toBeInTheDocument();
    await userEvent.keyboard(" ");
    await expect(people).toHaveAttribute("aria-expanded", "true");
    await expect(view.getByRole("link", { name: "Planner" })).toBeVisible();

    // The Finance section starts closed.
    const finance = view.getByRole("button", { name: "Finance" });
    await expect(finance).toHaveAttribute("aria-expanded", "false");
  },
};

/** The switcher is a button that has a menu: Enter opens it, Escape closes it and returns focus. */
export const SwitcherMenu: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <SidebarFrame>
      <VpsSidebar />
    </SidebarFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const switcher = view.getByRole("button", { name: "Vulto Professional Services" });
    await expect(switcher).toHaveAttribute("aria-haspopup", "true");
    await expect(switcher).toHaveAttribute("aria-expanded", "false");
    switcher.focus();
    await userEvent.keyboard("{Enter}");
    const menu = await within(document.body).findByRole("menu", {
      name: "Vulto Professional Services menu",
    });
    await expect(switcher).toHaveAttribute("aria-expanded", "true");
    await expect(within(menu).getAllByRole("menuitem").length).toBeGreaterThan(0);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(switcher).toHaveAttribute("aria-expanded", "false"));
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    // React Aria puts focus back on the frame after the overlay is gone.
    await waitFor(() => expect(switcher).toHaveFocus());
  },
};

/** The action shows on hover and focus-within; Tab reaches it while it is hidden. */
export const ItemAction: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <SidebarFrame>
      <VpsSidebar onNewProject={fn()} />
    </SidebarFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const action = view.getByRole("button", { name: "New project" });
    const shown = () =>
      Number(getComputedStyle(action.parentElement as HTMLElement).opacity);
    await expect(shown()).toBe(0);
    // Tab reaches it, and focus inside the row shows it.
    const projects = view.getByRole("link", { name: "Projects 17" });
    projects.focus();
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await waitFor(() => expect(shown()).toBe(1));
    await userEvent.keyboard("{Enter}");
  },
};

/** The switcher row with the search and new buttons (§14.5): names, and Tab order. */
export const SwitcherButtons: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <SidebarFrame>
      <VpsSidebar onSearch={fn()} onNew={fn()} />
    </SidebarFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const search = view.getByRole("button", { name: "Search" });
    const create = view.getByRole("button", { name: "New" });
    // Tab order: the switcher, then search, then new.
    await userEvent.tab();
    await expect(
      view.getByRole("button", { name: "Vulto Professional Services" }),
    ).toHaveFocus();
    await userEvent.tab();
    await expect(search).toHaveFocus();
    await userEvent.tab();
    await expect(create).toHaveFocus();
  },
};

/** Search opens the palette; so does the shortcut; the new button does not. */
export const SearchOpensPalette: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => <SidebarWithPalette />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const search = view.getByRole("button", { name: "Search" });
    // A click on a button focuses it, which is where focus returns to; the simulated click
    // does not move focus here, so the play does what the browser does.
    search.focus();
    await userEvent.click(search);
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Command palette",
    });
    await expect(view.getByTestId("open-state")).toHaveTextContent("Open.");
    await waitFor(() => expect(within(dialog).getByRole("searchbox")).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument(), { timeout: 5000 });
    // React Aria puts focus back on the next frame after the palette is gone.
    await waitFor(() => expect(search).toHaveFocus());
    await userEvent.click(view.getByRole("button", { name: "New" }));
    await expect(view.getByTestId("created")).toHaveTextContent("pressed 1 times");
    await expect(view.getByTestId("open-state")).toHaveTextContent("Closed.");
  },
};

/** Optional footer pinned below the navigation list (user/profile or help links). */
export const WithFooter: Story = {
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <SidebarFrame>
      <Sidebar
        aria-label="Primary"
        header={
          <SidebarSwitcher label="Vulto Professional Services" mark="VP">
            <MenuItem id="settings">Workspace settings</MenuItem>
          </SidebarSwitcher>
        }
        footer={
          <ul className="vps-sidebar__list">
            <SidebarItem href="#/settings" label="Workspace settings" icon={Settings} />
            <SidebarItem href="#/help" label="Help & docs" icon={CircleHelp} />
          </ul>
        }
      >
        <SidebarItem href="#/inbox" label="Inbox" icon={Inbox} count={3} />
        <SidebarItem href="#/tasks" label="My tasks" icon={ListTodo} isCurrent />
        <SidebarSection title="Delivery">
          <SidebarItem href="#/projects" label="Projects" icon={FolderKanban} />
        </SidebarSection>
      </Sidebar>
    </SidebarFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const nav = view.getByRole("navigation", { name: "Primary" });
    await expect(
      within(nav).getByRole("link", { name: "Workspace settings" }),
    ).toBeVisible();
    await expect(within(nav).getByRole("link", { name: "Help & docs" })).toBeVisible();
  },
};
