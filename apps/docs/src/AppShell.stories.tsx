import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AppShellPage, RealisticAppShell, ShellFrame } from "./AppShell";
import { LiveVpsSidebar } from "./Sidebar";

const meta = {
  title: "Patterns/App shell",
  component: AppShell,
  args: {
    sidebarMode: "docked",
    skipLabel: "Skip to content",
    mainLabel: "Workspace content",
    sidebar: <LiveVpsSidebar onSearch={() => {}} onNew={() => {}} />,
    children: <p>Main workspace content area.</p>,
  },
  argTypes: {
    sidebarMode: { control: "inline-radio", options: ["auto", "docked", "overlay"] },
    skipLabel: { control: "text" },
    mainLabel: { control: "text" },
    sidebarDrawerLabel: { control: "text" },
    sidebarToggleLabel: { control: "text" },
    sidebar: { control: false },
    header: { control: false },
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <ShellFrame>
          <Story />
        </ShellFrame>
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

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
  render: () => <AppShellPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
};

/** Combined realistic layout: AppShell + Sidebar + PageHeader + GroupBand + List. */
export const AppShellWithPageHeader: Story = {
  name: "App shell with page header",
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => {
    const onMenuAction = fn();
    const onFavouriteChange = fn();
    const onTabSelectionChange = fn();
    return (
      <ShellFrame>
        <RealisticAppShell
          sidebarMode="docked"
          onMenuAction={onMenuAction}
          onFavouriteChange={onFavouriteChange}
          onTabSelectionChange={onTabSelectionChange}
        />
      </ShellFrame>
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);

    // 1. Skip-to-content link is the first focusable element and jumps to <main>.
    await userEvent.tab();
    const skip = view.getByRole("link", { name: "Skip to content" });
    await expect(skip).toHaveFocus();
    await userEvent.click(skip);
    const main = view.getByRole("main");
    await expect(main).toHaveFocus();

    // 2. Verify landmarks and document focus order: sidebar -> header -> content.
    const nav = view.getByRole("navigation", { name: "Primary" });
    const header = view.getByRole("banner");
    const firstSidebarBtn = within(nav).getAllByRole("button")[0];
    const firstHeaderLink = within(header).getByRole("link", { name: "Clients" });
    await expect(firstSidebarBtn).toBeDefined();
    if (firstSidebarBtn) {
      await expect(
        Boolean(
          firstSidebarBtn.compareDocumentPosition(firstHeaderLink) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);
    }
    await expect(
      Boolean(header.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    // 3. Breadcrumb has aria-current="page" on the last item.
    const breadcrumb = within(header).getByRole("navigation", { name: "Breadcrumb" });
    const current = within(breadcrumb)
      .getByText("Q4 Platform Audit")
      .closest(".vps-page-header__link");
    await expect(current).toHaveAttribute("aria-current", "page");

    // 4. Favourite toggle flips aria-pressed on keyboard activation.
    const fav = within(header).getByRole("button", { name: "Favourite" });
    await expect(fav).toHaveAttribute("aria-pressed", "false");
    fav.focus();
    await userEvent.keyboard(" ");
    await expect(fav).toHaveAttribute("aria-pressed", "true");

    // 5. Overflow "..." menu opens and closes cleanly with Escape.
    const more = within(header).getByRole("button", { name: "More actions" });
    more.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(within(document.body).getByRole("menu")).toBeInTheDocument(),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(within(document.body).queryByRole("menu")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(more).toHaveFocus());
  },
};

/** Narrow viewport: sidebar collapses into a modal overlay drawer opened from PageHeader. */
export const OverlaySidebar: Story = {
  name: "Overlay sidebar",
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <ShellFrame narrow>
      <RealisticAppShell sidebarMode="overlay" />
    </ShellFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const toggle = view.getByRole("button", { name: "Open navigation" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    toggle.focus();
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const dialog = await waitFor(() =>
      within(document.body).getByRole("dialog", { name: "Navigation" }),
    );
    await expect(dialog).toBeInTheDocument();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Navigation" }),
      ).not.toBeInTheDocument(),
    );
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(toggle).toHaveFocus());
  },
};

/** Right-to-left layout verifying logical properties and mirrored breadcrumb chevron. */
export const RtlLayout: Story = {
  name: "RTL layout",
  ...noFrame,
  parameters: { layout: "padded" },
  render: () => (
    <ShellFrame dir="rtl">
      <RealisticAppShell sidebarMode="docked" />
    </ShellFrame>
  ),
};
