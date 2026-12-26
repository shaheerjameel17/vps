import type { Meta, StoryObj } from "@storybook/react-vite";
import { LabelChip, PanelSection, PanelStack } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  LabelsSection,
  PanelSectionPage,
  PanelSectionStateMatrix,
  ProjectPanelInBothThemes,
  SectionFrame,
  SubTasksSection,
} from "./PanelSection";

const meta = {
  title: "Components/Panel section",
  component: PanelSection,
  args: {
    title: "Labels",
    defaultExpanded: true,
    children: null,
  },
  argTypes: {
    title: { control: "text" },
    defaultExpanded: { control: "boolean" },
    isExpanded: { control: false },
    onExpandedChange: { control: false },
    add: { control: false },
    headingLevel: { control: "inline-radio", options: [2, 3, 4] },
    children: { control: false },
  },
} satisfies Meta<typeof PanelSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PanelSectionPage />,
};

/** Change the title and whether it starts open. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <SectionFrame>
      <PanelSection
        {...args}
        key={String(args.defaultExpanded)}
        add={{ label: "Add label", onAction: () => {} }}
      >
        <LabelChip color="7">Finance</LabelChip>
      </PanelSection>
    </SectionFrame>
  ),
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <PanelSectionStateMatrix />,
};

/** A whole project panel in Light and Dark: soft cards, muted titles, values with a lead. */
export const FullProjectPanel: Story = {
  parameters: { layout: "padded" },
  render: () => <ProjectPanelInBothThemes />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    for (const theme of ["light", "dark"]) {
      const side = within(view.getByRole("group", { name: `${theme} theme` }));
      for (const title of ["Properties", "Labels", "Milestones", "Activity"]) {
        await expect(side.getByRole("heading", { level: 2, name: title })).toBeVisible();
      }
      for (const label of ["Status", "Priority", "Lead", "Start date", "Target date"]) {
        const row = side.getByRole("term", { name: label }).parentElement;
        await expect(row?.querySelector(".vps-property-row__leading")).not.toBeNull();
      }
    }
  },
};

const onAdd = fn();

/** The title toggles with Enter and Space; the + is its own tab stop and adds. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <SectionFrame>
      <PanelStack>
        <LabelsSection onAdd={onAdd} />
        <SubTasksSection />
      </PanelStack>
    </SectionFrame>
  ),
  play: async ({ canvasElement }) => {
    onAdd.mockClear();
    const view = within(canvasElement);
    const labels = view.getByRole("button", { name: "Labels" });
    const add = view.getByRole("button", { name: "Add label" });
    await expect(labels).toHaveAttribute("aria-expanded", "true");
    const body = canvasElement.ownerDocument.getElementById(
      labels.getAttribute("aria-controls") ?? "",
    );
    await expect(body).not.toBeNull();
    await expect(labels.contains(add)).toBe(false);

    labels.focus();
    await userEvent.keyboard("{Enter}");
    await expect(labels).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard(" ");
    await expect(labels).toHaveAttribute("aria-expanded", "true");

    await userEvent.tab();
    await waitFor(() => expect(add).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await expect(onAdd).toHaveBeenCalledTimes(1);
    await expect(labels).toHaveAttribute("aria-expanded", "true");
    await expect(view.getByText("Contract")).toBeVisible();

    const subTasks = view.getByRole("button", { name: "Sub-tasks" });
    await expect(subTasks).toHaveAttribute("aria-expanded", "false");
    await expect(view.getByText("Collect signed timesheets")).not.toBeVisible();
  },
};
