import type { Meta, StoryObj } from "@storybook/react-vite";
import { GroupedList, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  CombinedProjectView,
  GroupedListPage,
  ListViewFrame,
  LiveGroupedList,
} from "./GroupedList";

const meta = {
  title: "Patterns/List with group bands",
  component: GroupedList,
  args: {
    "aria-label": "Project tasks",
    selectionMode: "multiple",
    bulkBarLabel: "Bulk actions",
    clearSelectionLabel: "Clear",
    children: null,
  },
  argTypes: {
    selectionMode: { control: "inline-radio", options: ["multiple", "none"] },
    children: { control: false },
    bulkActions: { control: false },
    selectedKeys: { control: false },
    defaultSelectedKeys: { control: false },
    disabledKeys: { control: false },
    onSelectionChange: { control: false },
    onAction: { control: false },
    renderEmptyState: { control: false },
    formatSelectedCount: { control: false },
    formatSelectionAnnouncement: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof GroupedList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <GroupedListPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ListViewFrame>
      <LiveGroupedList />
    </ListViewFrame>
  ),
};

export const KeyboardWalkthrough: Story = {
  name: "Keyboard walkthrough",
  parameters: { layout: "padded" },
  args: {
    onAction: fn(),
  },
  render: (args) => (
    <ListViewFrame>
      <LiveGroupedList defaultSelectedKeys={new Set()} onAction={args.onAction} />
    </ListViewFrame>
  ),
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const inProgressBand = view.getByRole("button", { name: "In progress 2" });
    const todoBand = view.getByRole("button", { name: "Todo 2" });

    // ArrowDown moves from band -> first row -> second row -> next band.
    inProgressBand.focus();
    await waitFor(() => expect(inProgressBand).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    const rows = [
      ...canvasElement.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]'),
    ];
    const firstRow = rows[0] as HTMLElement;
    const secondRow = rows[1] as HTMLElement;
    await waitFor(() => expect(firstRow).toHaveFocus());

    // Enter opens the focused row (when no rows are checked, per PLT-69) and marks it current.
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(secondRow).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await expect(args.onAction).toHaveBeenCalledWith("del-143");
    await waitFor(() => expect(secondRow).toHaveAttribute("aria-current", "true"));

    // ArrowDown crosses into the Todo band; ArrowLeft collapses, ArrowRight expands.
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(todoBand).toHaveFocus());
    await expect(todoBand).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(todoBand).toHaveAttribute("aria-expanded", "false"));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(todoBand).toHaveAttribute("aria-expanded", "true"));

    // Home / End move to first band and last row.
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(inProgressBand).toHaveFocus());
    await userEvent.keyboard("{End}");
    const lastRow = rows[rows.length - 1] as HTMLElement;
    await waitFor(() => expect(lastRow).toHaveFocus());

    // Space toggles check on the focused row; bulk bar appears and announcer updates politely.
    await userEvent.keyboard(" ");
    await waitFor(() => expect(lastRow).toHaveAttribute("aria-selected", "true"));
    const bulkBar = await waitFor(() =>
      view.getByRole("toolbar", { name: "Bulk actions" }),
    );
    await expect(bulkBar).toHaveTextContent("1 selected");
    await waitFor(() => {
      const announcer = document.querySelector('[data-live-announcer="true"]');
      expect(announcer?.textContent).toBe("1 item selected");
    });

    // Roving focus in the bulk bar: ArrowRight / ArrowLeft move across toolbar buttons.
    const bulkButtons = within(bulkBar).getAllByRole("button");
    const clearBtn = within(bulkBar).getByRole("button", { name: "Clear" });
    if (bulkButtons.length > 1) {
      clearBtn.focus();
      await expect(clearBtn).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect(bulkButtons[1]).toHaveFocus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect(clearBtn).toHaveFocus();
    }

    // Clear button in bulk bar clears selection, restores focus to the last focused row, and announces politely.
    await userEvent.click(clearBtn);
    await waitFor(() =>
      expect(
        view.queryByRole("toolbar", { name: "Bulk actions" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(lastRow).toHaveFocus());
    await waitFor(() => {
      const announcer = document.querySelector('[data-live-announcer="true"]');
      expect(announcer?.textContent).toBe("Selection cleared");
    });
  },
};

export const View: Story = {
  name: "View",
  parameters: { layout: "padded" },
  args: {
    onAction: fn(),
  },
  render: (args) => <CombinedProjectView onAction={args.onAction} />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    // PageHeader + ViewToolbar + GroupedList + bulk bar all render together.
    await expect(view.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    const toolbar = view.getByRole("toolbar", { name: "View options" });
    await expect(within(toolbar).getByRole("button", { name: "Filter" })).toBeVisible();
    await expect(
      within(toolbar).getByRole("button", { name: "Display options" }),
    ).toBeVisible();
    const bulkBar = view.getByRole("toolbar", { name: "Bulk actions" });
    await expect(bulkBar).toHaveTextContent("1 selected");

    // Toggle a display property from Display options and verify the popover closes on Escape.
    await userEvent.click(
      within(toolbar).getByRole("button", { name: "Display options" }),
    );
    const dialog = await waitFor(() =>
      within(document.body).getByRole("dialog", { name: "Display options" }),
    );
    await expect(within(dialog).getByRole("radio", { name: "List" })).toBeChecked();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Display options" }),
      ).not.toBeInTheDocument(),
    );
  },
};

export const RtlLayout: Story = {
  name: "RTL layout",
  parameters: { layout: "padded" },
  render: () => (
    <VultoProvider locale="ar">
      <ListViewFrame dir="rtl">
        <LiveGroupedList defaultSelectedKeys={new Set(["del-143"])} />
      </ListViewFrame>
    </VultoProvider>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const band = view.getByRole("button", { name: "In progress 2" });
    band.focus();
    await waitFor(() => expect(band).toHaveFocus());
    // In RTL, ArrowRight collapses and ArrowLeft expands.
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(band).toHaveAttribute("aria-expanded", "false"));
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(band).toHaveAttribute("aria-expanded", "true"));
  },
};
