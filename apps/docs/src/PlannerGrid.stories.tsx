import type { Meta, StoryObj } from "@storybook/react-vite";
import { PlannerGrid, VultoProvider, type PlannerRow, type PlannerWeek } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { day } from "./day";
import {
  dayMarkRows,
  PlannerFrame,
  PlannerGridPage,
  stateShowcaseRows,
  studioGroups,
  studioWeeks,
} from "./PlannerGrid";

const meta = {
  title: "Patterns/Planner grid",
  component: PlannerGrid,
  args: {
    "aria-label": "Vulto Studio resource planner",
    weeks: studioWeeks,
    groups: studioGroups,
    showTotals: true,
    showLegend: true,
  },
  argTypes: {
    showTotals: { control: "boolean" },
    showLegend: { control: "boolean" },
    isPending: { control: "boolean" },
    weeks: { control: false },
    rows: { control: false },
    groups: { control: false },
    selectedKey: { control: false },
    defaultSelectedKey: { control: false },
    onSelectionChange: { control: false },
    onFocusedKeyChange: { control: false },
    onAction: { control: false },
    renderEmptyState: { control: false },
    renderCellPopover: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof PlannerGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PlannerGridPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <PlannerFrame>
      <PlannerGrid {...args} />
    </PlannerFrame>
  ),
};

export const AllStates: Story = {
  name: "All cell states",
  parameters: { layout: "padded" },
  render: () => (
    <PlannerFrame>
      <PlannerGrid
        aria-label="Planner cell states"
        nameColumnLabel="Project"
        weeks={studioWeeks}
        rows={stateShowcaseRows}
        showLegend
      />
    </PlannerFrame>
  ),
};

/** Day marks and an unfilled need. The focused cell is logged, and each mark has its words. */
export const DayMarks: Story = {
  name: "Day marks and unfilled need",
  parameters: { layout: "padded" },
  args: { onFocusedKeyChange: fn() },
  render: (args) => (
    <PlannerFrame>
      <PlannerGrid
        aria-label="Planner day marks"
        weeks={studioWeeks}
        rows={dayMarkRows}
        showLegend
        onFocusedKeyChange={args.onFocusedKeyChange}
      />
    </PlannerFrame>
  ),
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const over = view.getByRole("gridcell", { name: "Sana Tariq, W2, 90% of 40 h" });
    await expect(over).toHaveAccessibleDescription(
      "Days over capacity: Wed 16 Dec: 10 h of 8 h",
    );
    await expect(
      view.getByRole("gridcell", { name: "Sana Tariq, W3, 67% of 24 h" }),
    ).toHaveAccessibleDescription(
      "Closed days: Thu 24 Dec: Annual leave; Fri 25 Dec: Public holiday",
    );

    over.focus();
    await expect(args.onFocusedKeyChange).toHaveBeenLastCalledWith("sana-tariq:w2");
    // J moves to the unfilled row, which says hours.
    await userEvent.keyboard("j");
    const need = view.getByRole("gridcell", {
      name: "Unfilled: Frontend Developer, W2, 16 h needed",
    });
    await waitFor(() => expect(need).toHaveFocus());
    await expect(args.onFocusedKeyChange).toHaveBeenLastCalledWith("unfilled-fe:w2");
    // K goes back. X selects the cell and opens nothing; Enter opens the list of days.
    await userEvent.keyboard("k");
    await waitFor(() => expect(over).toHaveFocus());
    await userEvent.keyboard("x");
    await expect(over).toHaveAttribute("aria-selected", "true");
    await expect(within(document.body).queryByRole("dialog")).toBeNull();
    await userEvent.keyboard("{Enter}");
    const days = await within(document.body).findByRole("list", {
      name: "Days over capacity",
    });
    await expect(days).toHaveTextContent("Wed 16 Dec");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(over).toHaveFocus());
  },
};

export const Loading: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <PlannerFrame>
      <PlannerGrid
        aria-label="Loading planner"
        weeks={studioWeeks}
        rows={[]}
        isPending
        loadingRowCount={4}
      />
    </PlannerFrame>
  ),
};

export const NarrowScroll: Story = {
  name: "Narrow horizontal scroll",
  parameters: { layout: "padded" },
  render: () => (
    <PlannerFrame narrow>
      <PlannerGrid
        aria-label="Narrow resource planner"
        weeks={studioWeeks}
        groups={studioGroups}
        showTotals
      />
    </PlannerFrame>
  ),
};

export const RightToLeft: Story = {
  name: "Right to left",
  parameters: { layout: "padded" },
  render: () => (
    <PlannerFrame dir="rtl">
      <PlannerGrid
        aria-label="Right to left resource planner"
        weeks={studioWeeks}
        groups={studioGroups}
        showTotals
        showLegend
      />
    </PlannerFrame>
  ),
};

export const KeyboardWalkthrough: Story = {
  name: "Keyboard walkthrough",
  parameters: { layout: "padded" },
  args: {
    onAction: fn(),
    onSelectionChange: fn(),
  },
  render: (args) => (
    <PlannerFrame>
      <PlannerGrid
        aria-label="Vulto Studio resource planner"
        weeks={studioWeeks}
        groups={studioGroups}
        showTotals
        showLegend
        onAction={args.onAction}
        onSelectionChange={args.onSelectionChange}
      />
    </PlannerFrame>
  ),
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const firstCell = view.getByRole("gridcell", { name: /^Bilal Ahmed, W1,/ });
    firstCell.focus();
    await waitFor(() => expect(firstCell).toHaveFocus());

    // ArrowRight moves to W2 (overallocated).
    await userEvent.keyboard("{ArrowRight}");
    const w2Cell = view.getByRole("gridcell", {
      name: /^Bilal Ahmed, W2,.*overallocated/,
    });
    await waitFor(() => expect(w2Cell).toHaveFocus());

    // ArrowRight moves to W3 (acknowledged), ArrowRight to W4 (32 h capacity + tentative).
    await userEvent.keyboard("{ArrowRight}");
    const w3Cell = view.getByRole("gridcell", {
      name: /^Bilal Ahmed, W3,.*acknowledged/,
    });
    await waitFor(() => expect(w3Cell).toHaveFocus());

    await userEvent.keyboard("{ArrowRight}");
    const w4Cell = view.getByRole("gridcell", {
      name: /^Bilal Ahmed, W4, 85% \+15% of 32 h, tentative$/,
    });
    await waitFor(() => expect(w4Cell).toHaveFocus());

    // Enter opens the cell detail popover; Escape closes it and returns focus to W4.
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelectionChange).toHaveBeenCalledWith("bilal-ahmed:w4");
    const dialog = await waitFor(() =>
      within(document.body).getByRole("dialog", { name: "Bilal Ahmed, W4 details" }),
    );
    await expect(dialog).toHaveTextContent("Capacity 32 h");
    await expect(dialog).toHaveTextContent("Vulto Studio");

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Bilal Ahmed, W4 details" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(w4Cell).toHaveFocus());

    // Home / End move to first and last week of the row; PageUp / PageDown jump by 4 weeks.
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(firstCell).toHaveFocus());
    await userEvent.keyboard("{PageDown}");
    const w5Cell = view.getByRole("gridcell", {
      name: /^Bilal Ahmed, W5,.*closed week$/,
    });
    await waitFor(() => expect(w5Cell).toHaveFocus());
    await userEvent.keyboard("{PageUp}");
    await waitFor(() => expect(firstCell).toHaveFocus());
    await userEvent.keyboard("{End}");
    const w6Cell = view.getByRole("gridcell", { name: /^Bilal Ahmed, W6,/ });
    await waitFor(() => expect(w6Cell).toHaveFocus());

    // ArrowDown moves to the same week (W6) in the next row (Sana Tariq).
    await userEvent.keyboard("{ArrowDown}");
    const sanaW6 = view.getByRole("gridcell", {
      name: /^Sana Tariq, W6, 0% of 40 h, empty$/,
    });
    await waitFor(() => expect(sanaW6).toHaveFocus());
  },
};

const edgeCaseRows: readonly PlannerRow[] = [
  {
    id: "zero-cap-work",
    name: "Zero capacity (work logged)",
    subtitle: "On leave · 0 h",
    cells: {
      w1: { committedMinutes: 480 },
      w2: { committedMinutes: 0 },
      w3: { committedMinutes: 0, tentativeMinutes: 240 },
    },
  },
  {
    id: "slight-over",
    name: "1 minute over vs full",
    subtitle: "Whole-minute check · 40 h",
    cells: {
      w1: { committedMinutes: 2401 },
      w2: { committedMinutes: 2400 },
      w3: { committedMinutes: Number.NaN },
    },
  },
];

export const EdgeCases: Story = {
  name: "Edge cases (A-17)",
  parameters: { layout: "padded" },
  render: () => (
    <PlannerFrame>
      <PlannerGrid
        aria-label="Planner edge cases"
        nameColumnLabel="Scenario"
        weeks={studioWeeks.slice(0, 3)}
        rows={edgeCaseRows}
        selectedKey="zero-cap-work:w1"
        showLegend
      />
    </PlannerFrame>
  ),
};

const largeWeeks: readonly PlannerWeek[] = Array.from({ length: 26 }, (_, i) => ({
  id: `w${i + 1}`,
  startDate: day("2026-12-07"),
  label: `W${i + 1}`,
  capacityMinutes: 2400,
  isClosed: i === 4,
}));

// 50×26 (1,300 cells) keeps Storybook jsdom axe runs well under the 20 s CI timeout;
// the full 200×26 (5,200-cell) O(1) render-count test lives in tests/planner-grid.test.tsx.
const largeRows: readonly PlannerRow[] = Array.from({ length: 50 }, (_, r) => ({
  id: `person-${r + 1}`,
  name: `Person ${r + 1}`,
  subtitle: "Delivery · 40 h",
  cells: Object.fromEntries(
    largeWeeks.map((w, c) => [
      w.id,
      {
        committedMinutes: ((r * 7 + c * 5) % 13) * 240,
        tentativeMinutes: (r + c) % 5 === 0 ? 240 : 0,
        isAcknowledged: (r + c) % 11 === 0,
      },
    ]),
  ),
}));

export const LargeGrid: Story = {
  name: "Large grid (50×26, A-18)",
  parameters: { layout: "padded" },
  render: () => (
    <PlannerFrame>
      <PlannerGrid
        aria-label="Large resource planner"
        weeks={largeWeeks}
        rows={largeRows}
        showTotals
        showLegend
      />
    </PlannerFrame>
  ),
};
