import type { Meta, StoryObj } from "@storybook/react-vite";
import { InboxItem, InboxList, size } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  docsNow,
  InboxEntryItem,
  InboxFrame,
  InboxItemPage,
  InboxItemStateMatrix,
  inboxEntries,
  VpsInbox,
  type InboxEntry,
} from "./InboxItem";

const meta = {
  title: "Components/Inbox item",
  component: InboxItem,
  args: {
    id: "item",
    title: "NWH-131 Reconcile Q3 timesheets against the Northwind statement of work",
    actor: "Ada Lovelace",
    action: "commented",
    time: new Date(docsNow.getTime() - 2 * 60 * 60_000),
    now: docsNow,
    description: "The totals match except for the Lisbon workshop week.",
    isUnread: true,
    isCurrent: false,
  },
  argTypes: {
    id: { control: false },
    title: { control: "text" },
    actor: { control: "text" },
    action: { control: "text" },
    time: { control: "date" },
    now: { control: false },
    locale: { control: "text" },
    description: { control: "text" },
    isUnread: { control: "boolean" },
    isCurrent: { control: "boolean" },
    icon: { control: false },
    avatarSrc: { control: false },
  },
} satisfies Meta<typeof InboxItem>;

export default meta;
type Story = StoryObj<typeof meta>;

const entry = (index: number) => inboxEntries[index] as InboxEntry;

const rowsOf = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]'),
];
const focused = (element: HTMLElement) => waitFor(() => expect(element).toHaveFocus());

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <InboxItemPage />,
};

/** Change the title, the people, the time, the description, unread and current. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <InboxFrame>
      <InboxList
        aria-label="Playground"
        onDone={fn()}
        onSnooze={fn()}
        onToggleRead={fn()}
      >
        <InboxItem {...args} time={new Date(args.time)} />
        <InboxEntryItem entry={entry(1)} />
      </InboxList>
    </InboxFrame>
  ),
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <InboxItemStateMatrix />,
};

const onOpen = fn();
const onDone = fn();
const onSnooze = fn();

/** Six items: two unread, one current, a reminder, and times from just now to ten days ago. */
export const VpsInboxStory: Story = {
  name: "VPS inbox",
  parameters: { layout: "padded" },
  render: () => (
    <InboxFrame>
      <VpsInbox onAction={onOpen} onDone={onDone} onSnooze={onSnooze} />
    </InboxFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const list = view.getByRole("grid", { name: "Inbox" });
    const rows = rowsOf(list);
    await expect(rows).toHaveLength(6);
    // Unread items say so in their name; read items do not.
    const unread = rows.filter((row) =>
      (row.getAttribute("aria-label") ?? "").startsWith("Unread, "),
    );
    await expect(unread).toHaveLength(2);
    await expect(
      within(list).getByRole("row", {
        name: /^Unread, NWH-131 Reconcile Q3 timesheets against the Northwind statement of work, Ada Lovelace commented, 2 minutes ago, The totals match/,
      }),
    ).toBeVisible();
    await expect(
      within(list).getByRole("row", {
        name: /^PLN-217 Review the staffing plan for the January kick-off, Priya Raman mentioned you, 3 hours ago/,
      }),
    ).toBeVisible();
    // One current item, and nothing is selected.
    const current = rows.filter((row) => row.hasAttribute("aria-current"));
    await expect(current).toHaveLength(1);
    await expect(rows.some((row) => row.hasAttribute("aria-selected"))).toBe(false);
    await expect(within(list).queryAllByRole("checkbox")).toHaveLength(0);
    // The unread dot is a shape: it is drawn, with a fill, on exactly the unread items.
    const probe = document.createElement("span");
    probe.style.background = "var(--color-icon-default)";
    canvasElement.append(probe);
    const drawn = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const filled = rows.filter((row) => {
      const dot = row.querySelector(".vps-inbox-item__dot") as HTMLElement;
      return getComputedStyle(dot).backgroundColor === drawn;
    });
    await expect(filled).toHaveLength(2);
    // The title is heavier when unread.
    const weight = (row: HTMLElement) =>
      Number(
        getComputedStyle(row.querySelector(".vps-inbox-item__title") as HTMLElement)
          .fontWeight,
      );
    await expect(weight(rows[0] as HTMLElement)).toBeGreaterThan(
      weight(rows[2] as HTMLElement),
    );
  },
};

/** The title, the meta line, the description and the actions start at one left edge (PLT-37). */
export const SharedLeftEdge: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <InboxFrame>
      <InboxList aria-label="Inbox" onDone={fn()} onSnooze={fn()} onToggleRead={fn()}>
        <InboxEntryItem entry={entry(0)} />
        <InboxEntryItem entry={entry(2)} />
      </InboxList>
    </InboxFrame>
  ),
  play: async ({ canvasElement }) => {
    for (const row of rowsOf(canvasElement)) {
      const left = (selector: string) =>
        (row.querySelector(selector) as HTMLElement).getBoundingClientRect().left;
      const title = left(".vps-inbox-item__title");
      for (const part of [
        ".vps-inbox-item__meta",
        ".vps-inbox-item__description",
        ".vps-inbox-item__actions",
      ]) {
        await expect(left(part)).toBeCloseTo(title, 1);
      }
      // The first action button starts there too: the group has no inset of its own.
      const button = row.querySelector(".vps-inbox-item__actions button") as HTMLElement;
      await expect(button.getBoundingClientRect().left).toBeCloseTo(title, 1);
    }
  },
};

/** Arrows move between items, Enter opens, Backspace marks done and H snoozes. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <InboxFrame>
      <VpsInbox onAction={onOpen} onDone={onDone} onSnooze={onSnooze} />
    </InboxFrame>
  ),
  play: async ({ canvasElement }) => {
    onOpen.mockClear();
    onDone.mockClear();
    onSnooze.mockClear();
    const view = within(canvasElement);
    const list = view.getByRole("grid", { name: "Inbox" });
    const rows = rowsOf(list);
    const row = (index: number) => rows[index] as HTMLElement;

    row(0).focus();
    await focused(row(0));
    await userEvent.keyboard("{ArrowDown}");
    await focused(row(1));
    await userEvent.keyboard("{End}");
    await focused(row(5));
    await userEvent.keyboard("{Home}");
    await focused(row(0));

    // Enter opens the unread item, which becomes current and read.
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith("n1"));
    await waitFor(() => expect(row(0)).toHaveAttribute("aria-current", "true"));
    await waitFor(() => expect(row(0).getAttribute("aria-label")).not.toMatch(/^Unread/));
    await expect(onDone).not.toHaveBeenCalled();

    // H snoozes the focused item; it leaves the list.
    await userEvent.keyboard("{ArrowDown}");
    await focused(row(1));
    await userEvent.keyboard("h");
    await waitFor(() => expect(onSnooze).toHaveBeenCalledWith("n2"));
    await waitFor(() => expect(rowsOf(list)).toHaveLength(5));

    // Backspace marks the focused item done.
    const next = rowsOf(list)[1] as HTMLElement;
    next.focus();
    await focused(next);
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(onDone).toHaveBeenCalledWith("n3"));
    await waitFor(() => expect(rowsOf(list)).toHaveLength(4));
  },
};

/** The actions are buttons with names. A press does the action and does not open the item. */
export const Actions: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <InboxFrame>
      <VpsInbox onAction={onOpen} onDone={onDone} onSnooze={onSnooze} />
    </InboxFrame>
  ),
  play: async ({ canvasElement }) => {
    onOpen.mockClear();
    onDone.mockClear();
    const view = within(canvasElement);
    const list = view.getByRole("grid", { name: "Inbox" });
    const first = rowsOf(list)[0] as HTMLElement;
    // Always reachable: the buttons exist and have names, shown or not.
    const names = within(first)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));
    await expect(names).toEqual(["Mark as done", "Snooze", "Mark as read"]);
    // Mark as read flips the dot and the name, and does not open the item.
    await userEvent.click(within(first).getByRole("button", { name: "Mark as read" }));
    await waitFor(() =>
      expect((rowsOf(list)[0] as HTMLElement).getAttribute("aria-label")).not.toMatch(
        /^Unread/,
      ),
    );
    await expect(onOpen).not.toHaveBeenCalled();
    // The button's name flips with the state. Whether it is drawn depends on the real pointer
    // and focus, so only its presence is asserted here.
    await waitFor(() =>
      expect(
        within(rowsOf(list)[0] as HTMLElement).getByRole("button", {
          name: "Mark as unread",
        }),
      ).toBeInTheDocument(),
    );
    // Done removes the item without opening it.
    await userEvent.click(
      within(rowsOf(list)[0] as HTMLElement).getByRole("button", {
        name: "Mark as done",
      }),
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledWith("n1"));
    await expect(onOpen).not.toHaveBeenCalled();
    await waitFor(() => expect(rowsOf(list)).toHaveLength(5));
  },
};

/** A long title is cut with an ellipsis; the whole text stays in the name and the title. */
export const LongTitle: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <InboxFrame width={size.overlay["dialog-sm"]}>
      <InboxList aria-label="Long title">
        <InboxEntryItem entry={entry(0)} />
      </InboxList>
    </InboxFrame>
  ),
  play: async ({ canvasElement }) => {
    const row = rowsOf(canvasElement)[0] as HTMLElement;
    const title = row.querySelector(".vps-inbox-item__title") as HTMLElement;
    await expect(title).toHaveAttribute("title", entry(0).title);
    await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    await expect(getComputedStyle(title).textOverflow).toBe("ellipsis");
    await expect(row.getAttribute("aria-label")).toContain(entry(0).title);
  },
};
