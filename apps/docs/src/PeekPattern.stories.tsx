import type { Meta, StoryObj } from "@storybook/react-vite";
import { PeekPanel, space, TextField, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { docsNow, docsToday } from "./day";
import { studioObjectTasks, type StudioObjectTask } from "./object-page-data";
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

const firstTask = studioObjectTasks[0];
const secondTask = studioObjectTasks[1];
const thirdTask = studioObjectTasks[2];
const fourthTask = studioObjectTasks[3];
if (!firstTask || !secondTask || !thirdTask || !fourthTask) {
  throw new Error("Expected studioObjectTasks fixtures");
}

const jkPeekTasks: readonly StudioObjectTask[] = [
  firstTask,
  secondTask,
  {
    ...thirdTask,
    id: "del-j01",
    key: "DEL-J01",
    title: "Justify multi-currency rounding variance",
  },
  {
    ...fourthTask,
    id: "del-k01",
    key: "DEL-K01",
    title: "Keep FX snapshot audit trail",
  },
];

/**
 * Verifies PLT-106 (A-08 & A-33):
 * - J/K from the list steps Peek even when rows start with "J..." and "K..." (no type-ahead jump)
 * - List focus follows J/K steps
 * - ArrowDown/ArrowUp in the list updates Peek via onFocusedKeyChange
 * - Escape in a text field outside Peek does not close it
 * - Escape returns focus to the currently peeked row
 */
export const TypeAheadArrowFollowAndEscape: Story = {
  name: "J/K type-ahead, arrow follow & Escape",
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space[12] }}>
      <TextField label="Filter tasks" placeholder="Filter..." />
      <ListWithPeekDemo tasks={jkPeekTasks} initialPeekIndex={0} withShell={false} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const rows = () => [
      ...canvasElement.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]'),
    ];
    const title0 = jkPeekTasks[0]?.title ?? "";
    const title1 = jkPeekTasks[1]?.title ?? "";
    const title2 = jkPeekTasks[2]?.title ?? "";
    const key0 = jkPeekTasks[0]?.key ?? "";

    // Peek starts open on row 0; breadcrumb uses distinct landmark name & aria-current="location".
    const dialog = await view.findByRole("dialog", { name: title0 });
    const peekNav = within(dialog).getByRole("navigation", { name: "Peek breadcrumb" });
    await expect(
      within(peekNav).getByText(key0).closest(".vps-breadcrumb__link"),
    ).toHaveAttribute("aria-current", "location");

    // 1. Escape in a filter text field outside Peek must NOT close Peek.
    const filterInput = view.getByLabelText("Filter tasks");
    await userEvent.click(filterInput);
    await expect(filterInput).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(view.getByRole("dialog", { name: title0 })).toBeVisible();

    // 2. Focus row 0 in the list behind Peek, then press J:
    //    must step to row 1 (not jump to "Justify..."), and list focus must follow to row 1.
    const row0 = rows()[0];
    if (!row0) throw new Error("Expected row 0");
    row0.focus();
    await waitFor(() => expect(row0).toHaveFocus());
    await userEvent.keyboard("j");
    await view.findByRole("dialog", { name: title1 });
    await waitFor(() => expect(rows()[1]).toHaveFocus());

    // 3. ArrowDown moves focus to row 2 ("Justify...") and Peek follows.
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(rows()[2]).toHaveFocus());
    await view.findByRole("dialog", { name: title2 });

    // 4. Press K from row 2 ("Justify..."): must step back to row 1 (not jump to "Keep..."),
    //    and list focus must follow to row 1.
    await userEvent.keyboard("k");
    await view.findByRole("dialog", { name: title1 });
    await waitFor(() => expect(rows()[1]).toHaveFocus());

    // 5. Escape closes Peek and returns focus to row 1.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(rows()[1]).toHaveFocus());
  },
};
