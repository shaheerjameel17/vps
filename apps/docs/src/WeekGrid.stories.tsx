import type { Meta, StoryObj } from "@storybook/react-vite";
import { WeekGrid } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  dayCapacity,
  DocsWeekGrid,
  openWeek,
  overWeek,
  weekCapacity,
  WeekGridPage,
  weekStart,
} from "./WeekGrid";

const meta = {
  title: "Patterns/Week grid",
  component: WeekGrid,
  args: {
    "aria-label": "Time, 7 to 13 December",
    startDate: weekStart,
    rows: openWeek,
    dayCapacity,
    weekCapacity,
    toggleLabel: "Billable",
    onMinutesChange: fn(),
    onToggleChange: fn(),
  },
  argTypes: {
    isLocked: { control: "boolean" },
    isPending: { control: "boolean" },
    startDate: { control: "text" },
    rows: { control: false },
    dayCapacity: { control: false },
    labels: { control: false },
    renderEmptyState: { control: false },
  },
  parameters: { layout: "padded" },
  render: (args) => <DocsWeekGrid {...args} />,
} satisfies Meta<typeof WeekGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <WeekGridPage />,
};

export const Playground: Story = {};

/** Every way to write an hour and a half, and Tab from day to day. */
export const TypeAndTab: Story = {
  play: async ({ args, canvas }) => {
    const cell = (name: string) => canvas.getByRole("textbox", { name });
    await userEvent.click(cell("Team meetings, Thu 10 Dec"));
    await userEvent.keyboard("1:30{Tab}");
    await expect(cell("Team meetings, Fri 11 Dec")).toHaveFocus();
    await expect(args.onMinutesChange).toHaveBeenLastCalledWith("w3", "2026-12-10", 90);
    await userEvent.keyboard("1.5{Tab}");
    await expect(args.onMinutesChange).toHaveBeenLastCalledWith("w3", "2026-12-11", 90);
    await userEvent.keyboard("90m{Tab}");
    await expect(args.onMinutesChange).toHaveBeenLastCalledWith("w3", "2026-12-12", 90);
    await expect(cell("Team meetings, Thu 10 Dec")).toHaveValue("1:30");
    await expect(cell("Team meetings, Sat 12 Dec")).toHaveValue("1:30");

    // After Sunday comes the toggle, and Shift+Tab goes back.
    await userEvent.tab();
    const toggle = canvas.getByRole("checkbox", { name: "Billable, Team meetings" });
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onToggleChange).toHaveBeenLastCalledWith("w3", true);
    await expect(toggle).toBeChecked();
    await userEvent.tab({ shift: true });
    await expect(cell("Team meetings, Sun 13 Dec")).toHaveFocus();

    // The totals follow.
    const row = within(canvas.getByRole("row", { name: /^Team meetings/ }));
    await expect(row.getByText("6 h 30 m")).toBeInTheDocument();
  },
};

/** The arrows and Enter go from cell to cell, but not while the caret is inside a text. */
export const ArrowKeys: Story = {
  play: async ({ args, canvas }) => {
    const cell = (name: string) =>
      canvas.getByRole<HTMLInputElement>("textbox", { name });
    await userEvent.click(cell("Reconcile Q3 timesheets, Mon 7 Dec"));
    await userEvent.keyboard("{ArrowDown}");
    await expect(cell("Review the staffing plan, Mon 7 Dec")).toHaveFocus();
    // All of the text is selected on arrival, so an arrow goes on at once.
    await userEvent.keyboard("{ArrowRight}");
    const tuesday = cell("Review the staffing plan, Tue 8 Dec");
    await expect(tuesday).toHaveFocus();
    tuesday.setSelectionRange(1, 1);
    await userEvent.keyboard("{ArrowRight}");
    await expect(tuesday).toHaveFocus();
    tuesday.setSelectionRange(4, 4);
    await userEvent.keyboard("{ArrowRight}");
    await expect(cell("Review the staffing plan, Wed 9 Dec")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowUp}");
    await expect(cell("Reconcile Q3 timesheets, Tue 8 Dec")).toHaveFocus();

    // Enter keeps the text and goes down; in the last row it stays.
    await userEvent.keyboard("2{Enter}");
    await expect(args.onMinutesChange).toHaveBeenLastCalledWith("w1", "2026-12-08", 120);
    await expect(tuesday).toHaveFocus();
    await userEvent.keyboard("{Enter}45m{Enter}");
    await expect(args.onMinutesChange).toHaveBeenLastCalledWith("w3", "2026-12-08", 45);
    await expect(args.onMinutesChange).toHaveBeenCalledTimes(2);
    await expect(cell("Team meetings, Tue 8 Dec")).toHaveFocus();

    // From Sunday to the toggle and up its column.
    cell("Team meetings, Sun 13 Dec").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowUp}");
    await expect(
      canvas.getByRole("checkbox", { name: "Billable, Review the staffing plan" }),
    ).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(cell("Review the staffing plan, Sun 13 Dec")).toHaveFocus();
  },
};

/** Escape puts the text back. What cannot be read stays, with a message, and is not reported. */
export const InvalidAndEscape: Story = {
  play: async ({ args, canvas }) => {
    const cell = canvas.getByRole("textbox", { name: "Team meetings, Tue 8 Dec" });
    await userEvent.click(cell);
    await userEvent.keyboard("7{Escape}");
    await expect(cell).toHaveValue("1:00");
    for (const text of ["lunch", "90"]) {
      await userEvent.clear(cell);
      await userEvent.type(cell, text);
      await userEvent.tab();
      await expect(cell).toHaveValue(text);
      await expect(cell).toBeInvalid();
      await expect(cell).toHaveAccessibleDescription(
        "Enter up to 24 hours a day, as 1:30, 1.5 or 90m.",
      );
    }
    await expect(args.onMinutesChange).not.toHaveBeenCalled();
    await userEvent.clear(cell);
    await userEvent.tab();
    await expect(cell).not.toBeInvalid();
    await expect(args.onMinutesChange).toHaveBeenLastCalledWith("w3", "2026-12-08", null);
  },
};

/** Over a day and over the week, in words and with an icon. The change is announced. */
export const OverCapacity: Story = {
  args: { rows: overWeek },
  play: async ({ canvas, canvasElement }) => {
    const totals = within(canvas.getByRole("row", { name: /^Total/ }));
    await expect(totals.getByText("9 h 30 m of 8 h, 1 h 30 m over")).toBeInTheDocument();
    await expect(totals.getByText("42 h of 40 h, 2 h over")).toBeInTheDocument();
    await expect(totals.getAllByText("8 h of 8 h")).toHaveLength(4);
    await userEvent.click(
      canvas.getByRole("textbox", { name: "Team meetings, Mon 7 Dec" }),
    );
    await userEvent.keyboard("30m{Tab}");
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.querySelector(".vps-announcer"),
      ).toHaveTextContent("Mon 7 Dec: 8 h 30 m of 8 h, 30 m over"),
    );
  },
};

/** An approved week is text: nothing in it can be changed, and it says why. */
export const Locked: Story = {
  args: { isLocked: true, labels: { locked: "Approved by Priya Raman" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("textbox")).toHaveLength(0);
    await expect(canvas.queryAllByRole("checkbox")).toHaveLength(0);
    await expect(canvas.getByRole("table")).toHaveAccessibleDescription(
      "Approved by Priya Raman",
    );
    await expect(canvas.getAllByText("Yes")).toHaveLength(2);
    await expect(canvas.getByText("No")).toBeInTheDocument();
  },
};

/** The arrows pass a row that is locked by itself. */
export const LockedRow: Story = {
  args: {
    rows: openWeek.map((row, index) => ({ ...row, isLocked: index === 1 })),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("textbox")).toHaveLength(14);
    canvas.getByRole("textbox", { name: "Reconcile Q3 timesheets, Mon 7 Dec" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(
      canvas.getByRole("textbox", { name: "Team meetings, Mon 7 Dec" }),
    ).toHaveFocus();
  },
};

/** On a narrow screen the days scroll and the names stay. */
export const Narrow: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "Needs layout: jsdom does not scroll." },
  render: (args) => (
    <div style={{ inlineSize: 390 }}>
      <DocsWeekGrid {...args} />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const frame = canvasElement.querySelector(".vps-week-grid__frame");
    const name = canvas.getByRole("rowheader", { name: /^Team meetings/ });
    const before = name.getBoundingClientRect().left;
    canvas.getByRole("textbox", { name: "Team meetings, Sun 13 Dec" }).focus();
    await expect(frame?.scrollLeft).toBeGreaterThan(0);
    await expect(name.getBoundingClientRect().left).toBe(before);
    // A cell that takes focus is not left under the names.
    const monday = canvas.getByRole("textbox", { name: "Team meetings, Mon 7 Dec" });
    monday.focus();
    await expect(monday.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      name.getBoundingClientRect().right,
    );
  },
};
