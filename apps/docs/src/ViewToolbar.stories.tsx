import type { Meta, StoryObj } from "@storybook/react-vite";
import { ViewToolbar, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  LiveViewToolbar,
  sampleFilterMenu,
  sampleGroupingOptions,
  ToolbarFrame,
  ViewToolbarPage,
} from "./ViewToolbar";

const meta = {
  title: "Patterns/View toolbar",
  component: ViewToolbar,
  args: {
    label: "View options",
    size: "sm",
    collapseMode: "never",
    filterMenu: sampleFilterMenu,
    filterLabel: "Filter",
    filterShortcut: "F",
    displayOptions: {
      groupingOptions: sampleGroupingOptions,
      defaultSelectedGroupingKey: "status",
    },
    defaultInsightsSelected: false,
    defaultPanelSelected: true,
  },
  argTypes: {
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    collapseMode: { control: "inline-radio", options: ["auto", "never", "always"] },
    filterMenu: { control: false },
    filterContent: { control: false },
    displayOptions: { control: false },
    displayOptionsSlot: { control: false },
    onFilterAction: { control: false },
    onFilterPress: { control: false },
    onInsightsChange: { control: false },
    onPanelChange: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof ViewToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ViewToolbarPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
};

export const KeyboardWalkthrough: Story = {
  name: "Keyboard walkthrough",
  parameters: { layout: "padded" },
  args: {
    onFilterAction: fn(),
  },
  render: (args) => (
    <ToolbarFrame>
      <LiveViewToolbar collapseMode="never" onFilterAction={args.onFilterAction} />
    </ToolbarFrame>
  ),
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const toolbar = view.getByRole("toolbar", { name: "View options" });

    // Roving focus: ArrowRight / ArrowLeft move between toolbar buttons.
    const filterBtn = within(toolbar).getByRole("button", { name: "Filter" });
    const displayBtn = within(toolbar).getByRole("button", { name: "Display options" });
    const insightsBtn = within(toolbar).getByRole("button", { name: "Insights" });
    const panelBtn = within(toolbar).getByRole("button", { name: "Side panel" });

    filterBtn.focus();
    await expect(filterBtn).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(displayBtn).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(insightsBtn).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(displayBtn).toHaveFocus();

    // Filter menu opens with Enter, chooses an action, and closes.
    filterBtn.focus();
    await userEvent.keyboard("{Enter}");
    const menu = await waitFor(() => within(document.body).getByRole("menu"));
    await userEvent.click(within(menu).getByRole("menuitem", { name: /Status/i }));
    await expect(args.onFilterAction).toHaveBeenCalledWith("status");
    await waitFor(() =>
      expect(within(document.body).queryByRole("menu")).not.toBeInTheDocument(),
    );

    // Display options popover opens with Enter and closes with Escape, returning focus.
    displayBtn.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(
        within(document.body).getByRole("dialog", { name: "Display options" }),
      ).toBeVisible(),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Display options" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(displayBtn).toHaveFocus());

    // Insights toggles aria-pressed; Side panel (PanelToggle) toggles aria-expanded via Space.
    await expect(insightsBtn).toHaveAttribute("aria-pressed", "false");
    insightsBtn.focus();
    await userEvent.keyboard(" ");
    await expect(insightsBtn).toHaveAttribute("aria-pressed", "true");

    await expect(panelBtn).toHaveAttribute("aria-expanded", "true");
    panelBtn.focus();
    await userEvent.keyboard(" ");
    await expect(panelBtn).toHaveAttribute("aria-expanded", "false");
  },
};

export const NarrowCollapse: Story = {
  name: "Narrow width collapse",
  parameters: { layout: "padded" },
  render: () => (
    <ToolbarFrame narrow>
      <LiveViewToolbar collapseMode="always" />
    </ToolbarFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const toolbar = view.getByRole("toolbar", { name: "View options" });
    // Primary controls stay inline; Insights & Side panel move to overflow menu.
    await expect(within(toolbar).getByRole("button", { name: "Filter" })).toBeVisible();
    await expect(
      within(toolbar).getByRole("button", { name: "Display options" }),
    ).toBeVisible();
    await expect(
      within(toolbar).queryByRole("button", { name: "Insights" }),
    ).not.toBeInTheDocument();

    const moreBtn = within(toolbar).getByRole("button", { name: "More view options" });
    await userEvent.click(moreBtn);
    const menu = await waitFor(() => within(document.body).getByRole("menu"));
    const insightsItem = within(menu).getByRole("menuitemcheckbox", { name: "Insights" });
    await expect(insightsItem).toHaveAttribute("aria-checked", "false");
    await userEvent.click(insightsItem);
    await waitFor(() => expect(insightsItem).toHaveAttribute("aria-checked", "true"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(within(document.body).queryByRole("menu")).not.toBeInTheDocument(),
    );
  },
};

export const RtlLayout: Story = {
  name: "RTL layout",
  parameters: { layout: "padded" },
  render: () => (
    <ToolbarFrame dir="rtl">
      <LiveViewToolbar collapseMode="never" />
    </ToolbarFrame>
  ),
};
