import type { Meta, StoryObj } from "@storybook/react-vite";
import { DisplayOptions, VultoProvider } from "@vps/ui";
import { expect, userEvent, waitFor, within } from "storybook/test";
import {
  DisplayOptionsPage,
  groupingOptions,
  LiveDisplayOptions,
  orderingOptions,
  propertyItems,
  subGroupingOptions,
} from "./DisplayOptions";

const meta = {
  title: "Patterns/Display options",
  component: DisplayOptions,
  args: {
    label: "Display options",
    shortcut: "Shift+V",
    defaultSelectedLayoutKey: "list",
    groupingOptions,
    defaultSelectedGroupingKey: "status",
    subGroupingOptions,
    defaultSelectedSubGroupingKey: "none",
    orderingOptions,
    defaultSelectedOrderingKey: "priority",
    toggles: [
      { id: "empty-groups", label: "Show empty groups", defaultSelected: false },
      { id: "sub-tasks", label: "Show sub-tasks", defaultSelected: true },
    ],
    properties: propertyItems,
    defaultSelectedPropertyKeys: new Set(["priority", "labels", "due"]),
  },
  argTypes: {
    triggerVariant: {
      control: "inline-radio",
      options: ["primary", "secondary", "ghost", "danger"],
    },
    triggerSize: { control: "inline-radio", options: ["sm", "md", "lg"] },
    layouts: { control: false },
    groupingOptions: { control: false },
    subGroupingOptions: { control: false },
    orderingOptions: { control: false },
    toggles: { control: false },
    properties: { control: false },
    selectedPropertyKeys: { control: false },
    defaultSelectedPropertyKeys: { control: false },
    onLayoutSelectionChange: { control: false },
    onGroupingSelectionChange: { control: false },
    onSubGroupingSelectionChange: { control: false },
    onOrderingSelectionChange: { control: false },
    onPropertySelectionChange: { control: false },
    onReset: { control: false },
    onOpenChange: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof DisplayOptions>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <DisplayOptionsPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  render: () => <LiveDisplayOptions />,
};

export const KeyboardWalkthrough: Story = {
  name: "Keyboard walkthrough",
  parameters: { layout: "padded" },
  render: () => <LiveDisplayOptions />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const trigger = view.getByRole("button", { name: "Display options" });

    // Open with Enter.
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await waitFor(() =>
      within(document.body).getByRole("dialog", { name: "Display options" }),
    );

    // Layout segmented toggle switches List -> Board -> Timeline via ArrowRight.
    const listRadio = within(dialog).getByRole("radio", { name: "List" });
    const boardRadio = within(dialog).getByRole("radio", { name: "Board" });
    await expect(listRadio).toBeChecked();
    listRadio.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(boardRadio).toBeChecked());
    await expect(view.getByTestId("display-summary")).toHaveTextContent("Layout: board");

    // Selects are labelled.
    await expect(
      within(dialog).getByRole("button", { name: /Status.*Grouping/i }),
    ).toBeVisible();
    await expect(
      within(dialog).getByRole("button", { name: /Sub-grouping/i }),
    ).toBeVisible();
    await expect(within(dialog).getByRole("button", { name: /Ordering/i })).toBeVisible();

    // Switch toggles with Space.
    const emptySwitch = within(dialog).getByRole("switch", {
      name: "Show empty groups",
    });
    await expect(emptySwitch).not.toBeChecked();
    emptySwitch.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(emptySwitch).toBeChecked());

    // Display-property pill toggles selection.
    const estimateChip = within(dialog).getByRole("row", { name: "Estimate" });
    await expect(estimateChip).toHaveAttribute("aria-selected", "false");
    await userEvent.click(estimateChip);
    await waitFor(() => expect(estimateChip).toHaveAttribute("aria-selected", "true"));
    await expect(view.getByTestId("display-summary")).toHaveTextContent("Properties: 5");

    // Escape closes the popover and returns focus to the trigger.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Display options" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
