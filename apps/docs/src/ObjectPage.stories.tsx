import type { Meta, StoryObj } from "@storybook/react-vite";
import { ObjectPage, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { docsNow, docsToday } from "./day";
import {
  CollapsibleSections,
  EditableTitlePage,
  ObjectPageDocsPage,
  RealisticObjectPage,
} from "./ObjectPage";
import { longDescriptionParagraphs } from "./object-page-data";

const meta = {
  title: "Patterns/Object page",
  component: ObjectPage,
  args: {
    title: "Migrate client billing export to multi-currency ledger",
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other" locale="en-GB" today={docsToday} now={docsNow}>
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof ObjectPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const onExpandedChange = fn();

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ObjectPageDocsPage />,
};

/**
 * Combined story: AppShell + PageHeader + ViewToolbar panel toggle + ObjectPage with
 * collapsible Panel sections (Properties, Labels, Project, Relations) and Comments & activity.
 */
export const CombinedObjectPage: Story = {
  name: "App shell + Object page",
  parameters: { layout: "padded" },
  render: () => <RealisticObjectPage />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);

    // 1. Landmarks and heading order: h1 is the object title, h2 for sections & panel cards.
    const h1 = view.getByRole("heading", {
      level: 1,
      name: "Migrate client billing export to multi-currency ledger",
    });
    await expect(h1).toBeVisible();
    const panel = view.getByRole("complementary", { name: "Task properties" });
    await expect(panel).toBeVisible();

    // 2. Panel toggle (disclosure semantics) hides and shows the whole properties panel.
    const toggle = view.getByRole("button", { name: "Properties panel" });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveAttribute("aria-controls", panel.id);
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toHaveAttribute("inert");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(panel).not.toHaveAttribute("inert");

    // 3. Collapsible PanelSection disclosure toggles aria-expanded via keyboard.
    const labelsToggle = within(panel).getByRole("button", { name: "Labels" });
    await expect(labelsToggle).toHaveAttribute("aria-expanded", "true");
    labelsToggle.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(labelsToggle).toHaveAttribute("aria-expanded", "false"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(labelsToggle).toHaveAttribute("aria-expanded", "true"));

    // 4. Comment composer: primary button disabled when empty, submits when filled.
    const submit = view.getByRole("button", { name: "Comment" });
    await expect(submit).toBeDisabled();
    const textarea = view.getByRole("textbox", { name: "Add a comment" });
    await userEvent.type(
      textarea,
      "Verified EUR credit note rounding against November batch.",
    );
    await expect(submit).toBeEnabled();
    await userEvent.click(submit);
    await expect(
      view.getByText("Verified EUR credit note rounding against November batch."),
    ).toBeVisible();
    await expect(submit).toBeDisabled();
  },
};

export const PanelHidden: Story = {
  name: "Panel hidden",
  parameters: { layout: "padded" },
  render: () => <RealisticObjectPage defaultPanelOpen={false} withShell={false} />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const toggle = view.getByRole("button", { name: "Properties panel" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    const panel = canvasElement.querySelector('aside[aria-label="Task properties"]');
    await expect(panel).not.toBeNull();
    await expect(toggle).toHaveAttribute("aria-controls", panel?.id ?? "");
    await expect(panel).toHaveAttribute("inert");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const visiblePanel = view.getByRole("complementary", { name: "Task properties" });
    await expect(visiblePanel).not.toHaveAttribute("inert");
  },
};

const onTitleChange = fn();

/** Press or Enter edits the title; Enter or leaving saves; Escape cancels (§22.5). */
export const EditableTitle: Story = {
  name: "Editable title",
  parameters: { layout: "padded" },
  render: () => (
    <EditableTitlePage initialTitle="Harbour audit" onTitleChange={onTitleChange} />
  ),
  play: async ({ canvasElement }) => {
    onTitleChange.mockClear();
    const view = within(canvasElement);
    const heading = () => view.getByRole("heading", { level: 1 });
    const title = (name: string) => within(heading()).getByRole("button", { name });
    const field = () => within(heading()).getByRole("textbox", { name: "Edit title" });

    // A press edits, and Enter saves the trimmed title and gives focus back.
    await expect(title("Harbour audit")).toHaveAccessibleDescription("Edit title");
    await userEvent.click(title("Harbour audit"));
    await waitFor(() => expect(field()).toHaveFocus());
    await userEvent.keyboard(" 2027  {Enter}");
    await expect(onTitleChange).toHaveBeenLastCalledWith("Harbour audit 2027");
    await waitFor(() => expect(title("Harbour audit 2027")).toHaveFocus());

    // Enter edits, and Escape brings the old title back.
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(field()).toHaveFocus());
    await userEvent.clear(field());
    await userEvent.type(field(), "Nothing");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(title("Harbour audit 2027")).toHaveFocus());

    // An empty title is not saved.
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(field()).toHaveFocus());
    await userEvent.clear(field());
    await userEvent.tab();
    await waitFor(() => expect(title("Harbour audit 2027")).toBeVisible());

    // Leaving the field saves.
    await userEvent.click(title("Harbour audit 2027"));
    await userEvent.type(field(), "!");
    await userEvent.tab();
    await waitFor(() => expect(title("Harbour audit 2027!")).toBeVisible());
    await expect(onTitleChange).toHaveBeenCalledTimes(2);
  },
};

export const SectionsCollapsed: Story = {
  name: "Sections collapsed",
  parameters: { layout: "padded" },
  render: () => (
    <RealisticObjectPage
      withShell={false}
      defaultExpanded={{
        properties: true,
        labels: false,
        project: false,
        relations: false,
      }}
    />
  ),
};

/** A section that closes: its heading is the button, and its action stays when it is closed. */
export const CollapsibleSection: Story = {
  parameters: { layout: "padded" },
  render: () => <CollapsibleSections onExpandedChange={onExpandedChange} />,
  play: async ({ canvasElement }) => {
    onExpandedChange.mockClear();
    const view = within(canvasElement);
    const toggle = view.getByRole("button", { name: "Deliverables" });
    await expect(
      view.getByRole("heading", { level: 2, name: "Deliverables" }),
    ).toContainElement(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(onExpandedChange).toHaveBeenCalledWith(false);
    await waitFor(() => expect(view.getByText(/Kick-off report/)).not.toBeVisible());
    await expect(view.getByRole("button", { name: "View all" })).toBeVisible();
    await userEvent.keyboard(" ");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  },
};

export const EmptyComments: Story = {
  name: "Empty comments",
  parameters: { layout: "padded" },
  render: () => <RealisticObjectPage comments={[]} withShell={false} />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await expect(view.getByText("No comments yet")).toBeVisible();
    await expect(view.getByRole("button", { name: "Comment" })).toBeDisabled();
  },
};

export const LongText: Story = {
  name: "Long text",
  parameters: { layout: "padded" },
  render: () => (
    <RealisticObjectPage description={longDescriptionParagraphs} withShell={false} />
  ),
};

export const NarrowStacked: Story = {
  name: "Narrow (stacked panel)",
  parameters: { layout: "padded" },
  render: () => <RealisticObjectPage narrow panelLayout="stacked" withShell={false} />,
};

export const RtlLayout: Story = {
  name: "RTL layout",
  parameters: { layout: "padded" },
  render: () => <RealisticObjectPage dir="rtl" withShell={false} />,
};
