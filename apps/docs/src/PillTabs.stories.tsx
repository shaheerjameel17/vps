import type { Meta, StoryObj } from "@storybook/react-vite";
import { PillTabs } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  iconTabs,
  manyTabs,
  pageTabs,
  PillTabsPage,
  PillTabsStateMatrix,
} from "./PillTabs";

const meta = {
  title: "Components/Pill tabs",
  component: PillTabs,
  args: {
    "aria-label": "Project",
    tabs: pageTabs,
    defaultSelectedKey: "overview",
    onSelectionChange: fn(),
  },
  argTypes: {
    tabs: { control: "object" },
    orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
    keyboardActivation: { control: "inline-radio", options: ["automatic", "manual"] },
    isDisabled: { control: "boolean" },
    "aria-label": { control: "text" },
  },
} satisfies Meta<typeof PillTabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PillTabsPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <PillTabsStateMatrix />,
};

export const WithIconsAndCounts: Story = {
  parameters: { layout: "padded" },
  args: { "aria-label": "My work", tabs: iconTabs, defaultSelectedKey: "inbox" },
};

/** More tabs than fit: the list scrolls sideways instead of wrapping. */
export const Overflow: Story = {
  parameters: { layout: "padded" },
  args: {
    "aria-label": "Project sections",
    tabs: manyTabs,
    defaultSelectedKey: "overview",
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "var(--size-overlay-dialog-sm)" }}>
        <Story />
      </div>
    ),
  ],
};

export const Vertical: Story = {
  parameters: { layout: "padded" },
  args: { orientation: "vertical" },
};

/** Tab reaches the selected tab, arrows and Home and End move and select, Tab enters the panel. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    await expect(view.getByRole("tablist", { name: "Project" })).toBeInTheDocument();
    const tabs = view.getAllByRole("tab");
    await expect(tabs).toHaveLength(4);
    await expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    // Only the selected tab is in the tab order.
    await expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1, -1]);
    await userEvent.tab();
    await expect(tabs[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(tabs[1]).toHaveFocus();
    await expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith("activity"));
    // The tab and its panel name each other.
    const panel = view.getByRole("tabpanel");
    await expect(panel).toHaveAccessibleName("Activity");
    await expect(tabs[1]).toHaveAttribute("aria-controls", panel.id);
    await userEvent.keyboard("{End}");
    // The last tab is disabled, so End stops at the last one that can be chosen.
    await expect(tabs[2]).toHaveFocus();
    await userEvent.keyboard("{Home}");
    await expect(tabs[0]).toHaveFocus();
    await expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(tabs[2]).toHaveFocus();
    await userEvent.tab();
    await expect(view.getByRole("tabpanel")).toHaveFocus();
  },
};
