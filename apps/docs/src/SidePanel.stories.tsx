import type { Meta, StoryObj } from "@storybook/react-vite";
import { SidePanel, SidePanelProvider, PanelToggle } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LabelsSection } from "./PanelSection";
import { PanelToggleStateMatrix, SidePanelPage, TaskSidePanelDemo } from "./SidePanel";

const meta = {
  title: "Components/Side panel",
  component: SidePanel,
  args: {
    "aria-label": "Task details",
    children: null,
  },
  argTypes: {
    "aria-label": { control: "text" },
    children: { control: false },
  },
} satisfies Meta<typeof SidePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SidePanelPage />,
};

/** Change the panel's name. Use the toggle to show and hide it. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <SidePanelProvider>
      <PanelToggle />
      <SidePanel {...args}>
        <LabelsSection />
      </SidePanel>
    </SidePanelProvider>
  ),
};

export const ToggleStates: Story = {
  parameters: { layout: "padded" },
  render: () => <PanelToggleStateMatrix />,
};

const onAdd = fn();

/** Properties, Labels with +, Sub-tasks closed and Activity, with the toggle in the tab bar. */
export const TaskSidePanelStory: Story = {
  name: "Task side panel",
  parameters: { layout: "fullscreen" },
  render: () => <TaskSidePanelDemo onAdd={onAdd} />,
  play: async ({ canvasElement }) => {
    onAdd.mockClear();
    const view = within(canvasElement);
    const panel = view.getByRole("complementary", { name: "Task details" });
    await expect(panel).toBeVisible();
    for (const title of ["Properties", "Labels", "Activity"]) {
      await expect(view.getByRole("button", { name: title })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    }
    await expect(view.getByRole("button", { name: "Sub-tasks" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    const toggle = view.getByRole("button", { name: "Side panel" });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveAttribute("aria-controls", panel.id);

    toggle.focus();
    await userEvent.keyboard("{Enter}");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(panel).not.toBeVisible(), { timeout: 4000 });
    await expect(view.queryByRole("complementary")).toBeNull();
    await expect(toggle).toHaveFocus();
    // Nothing inside the hidden panel can take focus.
    await userEvent.tab();
    await expect(panel.contains(canvasElement.ownerDocument.activeElement)).toBe(false);

    toggle.focus();
    await userEvent.keyboard(" ");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(panel).toBeVisible(), { timeout: 4000 });
  },
};
