import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, IconButton, Link, PageHeader, Plus, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  HeaderFrame,
  LivePageHeader,
  PageHeaderPage,
  pageHeaderMenuItems,
  pageHeaderTabActions,
  projectBreadcrumb,
  projectTabs,
} from "./PageHeader";

const meta = {
  title: "Patterns/Page header",
  component: PageHeader,
  args: {
    breadcrumb: projectBreadcrumb,
    defaultFavourite: false,
    menu: pageHeaderMenuItems,
    actions: (
      <>
        <IconButton icon={Link} label="Copy link" variant="ghost" size="sm" />
        <Button variant="primary" size="sm" iconStart={Plus}>
          New task
        </Button>
      </>
    ),
    tabs: projectTabs,
    defaultSelectedTabKey: "tasks",
    tabBarActions: pageHeaderTabActions,
  },
  argTypes: {
    breadcrumbLabel: { control: "text" },
    favouriteLabel: { control: "text" },
    menuLabel: { control: "text" },
    tabsLabel: { control: "text" },
    breadcrumb: { control: false },
    menu: { control: false },
    actions: { control: false },
    tabs: { control: false },
    tabBarActions: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <HeaderFrame>
          <Story />
        </HeaderFrame>
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof PageHeader>;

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
  render: () => <PageHeaderPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
};

export const TopBarOnly: Story = {
  name: "Top bar only",
  parameters: { layout: "padded" },
  args: {
    breadcrumb: [
      { id: "audit", label: "Q4 Platform Audit", href: "#/projects/audit" },
      { id: "task", label: "DEL-142 Finalise migration checklist" },
    ],
    tabs: undefined,
    tabBarActions: undefined,
  },
};

export const KeyboardWalkthrough: Story = {
  name: "Keyboard walkthrough",
  parameters: { layout: "padded" },
  args: {
    onFavouriteChange: fn(),
    onMenuAction: fn(),
    onTabSelectionChange: fn(),
  },
  render: (args) => <LivePageHeader onMenuAction={args.onMenuAction} />,
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);

    // Breadcrumb is a labelled nav with aria-current="page" on the last item.
    const breadcrumbNav = view.getByRole("navigation", { name: "Breadcrumb" });
    const currentCrumb = within(breadcrumbNav)
      .getByText("Q4 Platform Audit")
      .closest(".vps-page-header__link");
    await expect(currentCrumb).toHaveAttribute("aria-current", "page");

    // Ancestor breadcrumb link is keyboard reachable.
    const firstCrumb = within(breadcrumbNav).getByRole("link", { name: "Clients" });
    firstCrumb.focus();
    await expect(firstCrumb).toHaveFocus();

    // Favourite toggle updates aria-pressed via Space.
    const fav = view.getByRole("button", { name: "Favourite" });
    await expect(fav).toHaveAttribute("aria-pressed", "false");
    fav.focus();
    await userEvent.keyboard(" ");
    await expect(fav).toHaveAttribute("aria-pressed", "true");

    // Overflow "..." menu opens via Enter, chooses an action, and closes.
    const menuTrigger = view.getByRole("button", { name: "More actions" });
    menuTrigger.focus();
    await userEvent.keyboard("{Enter}");
    const menu = await waitFor(() => within(document.body).getByRole("menu"));
    const rename = within(menu).getByRole("menuitem", { name: /Rename project/i });
    await userEvent.click(rename);
    await expect(args.onMenuAction).toHaveBeenCalledWith("rename");
    await waitFor(() =>
      expect(within(document.body).queryByRole("menu")).not.toBeInTheDocument(),
    );

    // Pill tabs move selection with ArrowRight.
    const tasksTab = view.getByRole("tab", { name: /Tasks/i });
    await expect(tasksTab).toHaveAttribute("aria-selected", "true");
    tasksTab.focus();
    await userEvent.keyboard("{ArrowRight}");
    const activityTab = view.getByRole("tab", { name: /Activity/i });
    await expect(activityTab).toHaveAttribute("aria-selected", "true");
  },
};
