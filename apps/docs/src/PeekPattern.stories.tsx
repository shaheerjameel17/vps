import type { Meta, StoryObj } from "@storybook/react-vite";
import { PeekPanel, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { docsNow, docsToday } from "./day";
import { studioObjectTasks } from "./object-page-data";
import { ListWithPeekDemo, PeekPatternPage } from "./PeekPattern";

const meta = {
  title: "Patterns/Peek",
  component: PeekPanel,
  args: {
    breadcrumb: [{ label: "Q4 Platform Audit" }, { label: "DEL-214" }],
    children: "Task peek details",
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other" locale="en-GB" today={docsToday} now={docsNow}>
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof PeekPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PeekPatternPage />,
};

/**
 * Combined story: AppShell + PageHeader + interactive List + non-modal PeekPanel.
 * Exercises Enter to open, J/K and buttons to step, clicking a row behind Peek while open,
 * and Escape returning focus to the current row.
 */
export const ListWithPeek: Story = {
  name: "List with Peek",
  parameters: { layout: "padded" },
  render: () => {
    const onOpenFullPage = fn();
    return <ListWithPeekDemo initialPeekIndex={null} onOpenFullPage={onOpenFullPage} />;
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const rows = () => [
      ...canvasElement.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]'),
    ];

    // 1. Focus first row and press Enter to open Peek.
    const firstRow = rows()[0];
    await expect(firstRow).toBeDefined();
    if (!firstRow) throw new Error("Expected first row");
    firstRow.focus();
    await waitFor(() => expect(firstRow).toHaveFocus());
    await userEvent.keyboard("{Enter}");

    const firstTitle = studioObjectTasks[0]?.title ?? "";
    const secondTitle = studioObjectTasks[1]?.title ?? "";
    const thirdTitle = studioObjectTasks[2]?.title ?? "";

    const dialog = await view.findByRole("dialog", { name: firstTitle });
    await expect(dialog).toHaveAttribute("aria-modal", "false");
    await waitFor(() => expect(dialog).toHaveFocus());
    await expect(within(dialog).getByRole("button", { name: "Previous" })).toBeDisabled();

    // 2. Step Next with J key, then back with K key.
    await userEvent.keyboard("j");
    await view.findByRole("dialog", { name: secondTitle });
    await userEvent.keyboard("k");
    await view.findByRole("dialog", { name: firstTitle });

    // 3. Step Next via the header button.
    await userEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    await view.findByRole("dialog", { name: secondTitle });

    // 4. List behind stays interactive: clicking the third row updates Peek directly.
    const thirdRow = rows()[2];
    if (!thirdRow) throw new Error("Expected third row");
    await userEvent.click(thirdRow);
    await view.findByRole("dialog", { name: thirdTitle });

    // 5. Escape closes Peek and returns focus to the currently peeked row (row 2).
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(rows()[2]).toHaveFocus());
  },
};

export const FirstAndLastBounds: Story = {
  name: "Last item (Next disabled)",
  parameters: { layout: "padded" },
  render: () => (
    <ListWithPeekDemo initialPeekIndex={studioObjectTasks.length - 1} withShell={false} />
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const lastTask = studioObjectTasks[studioObjectTasks.length - 1];
    if (!lastTask) throw new Error("Expected last task");
    const dialog = await view.findByRole("dialog", { name: lastTask.title });
    await expect(within(dialog).getByRole("button", { name: "Next" })).toBeDisabled();
    await expect(within(dialog).getByRole("button", { name: "Previous" })).toBeEnabled();
  },
};

export const NarrowAndRtl: Story = {
  name: "Narrow & RTL",
  parameters: { layout: "padded" },
  render: () => <ListWithPeekDemo narrow dir="rtl" withShell={false} />,
};
