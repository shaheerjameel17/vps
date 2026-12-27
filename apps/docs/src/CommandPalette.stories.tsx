import type { Meta, StoryObj } from "@storybook/react-vite";
import { CommandPalette } from "@vps/ui";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import {
  CommandPalettePage,
  FuzzyPalette,
  PaletteLauncher,
  ShortcutPalette,
  VpsPaletteItems,
} from "./CommandPalette";

const meta = {
  title: "Components/Command palette",
  component: CommandPalette,
  args: {
    label: "Command palette",
    placeholder: "Search or run a command",
    searchLabel: "Search commands",
    resultsLabel: "Results",
    context: "in this task",
    onAction: fn(),
    children: <VpsPaletteItems />,
  },
  argTypes: {
    label: { control: "text" },
    placeholder: { control: "text" },
    searchLabel: { control: "text" },
    resultsLabel: { control: "text" },
    context: { control: "text" },
    defaultQuery: { control: "text" },
    isOpen: { control: false },
    defaultOpen: { control: false },
    children: { control: false },
    onOpenChange: { control: false },
    onRemoveContext: { control: false },
    onQueryChange: { control: false },
    emptyMessage: { control: false },
  },
} satisfies Meta<typeof CommandPalette>;

export default meta;
type Story = StoryObj<typeof meta>;

const onRun = fn();

const page = (name: string) => within(document.body).findByRole("dialog", { name });
const dialogOf = async () => page("Command palette");
const options = (dialog: HTMLElement) => within(dialog).queryAllByRole("menuitem");
/** How long a play waits for a fade to finish: the fade is motion.fast, but a busy or background page runs it late. */
const exitTimeout = { timeout: 5000 };

const nextFrames = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
/**
 * Sets what the field holds, and tells it, as the browser does for a person who types. The
 * keyboard of user-event writes the text but React never hears the change here, so the plays
 * use this; the keys that are not text (arrows, Enter, Backspace, Escape) go through
 * `userEvent.keyboard`, and typing by hand was checked in the browser.
 */
function enter(field: HTMLElement, text: string) {
  // The browser announces the kind of edit first; the field uses it to focus the first
  // match when text is added, and to clear the focused result when text is taken away.
  fireEvent(
    field,
    new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      data: text,
      inputType: text ? "insertText" : "deleteContentBackward",
    }),
  );
  fireEvent.input(field, { target: { value: text } });
}

/**
 * Waits until the palette has settled after it opens: focus is in the field and React has
 * finished wiring it. A person cannot type or press a key in the first few milliseconds; a
 * script can, so the plays wait as a person would.
 */
async function settled(dialog: HTMLElement) {
  const field = within(dialog).getByRole("searchbox");
  await waitFor(() => expect(field).toHaveFocus());
  await nextFrames();
  return field;
}

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <CommandPalettePage />,
};

/** Every property in the Controls panel; the button opens the palette. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => {
    // The launcher owns the open state, so the two Controls that would fight it are dropped.
    const rest: Record<string, unknown> = { ...args };
    delete rest.isOpen;
    delete rest.defaultOpen;
    return <PaletteLauncher {...rest} />;
  },
};

/** The VPS palette: Navigation, Create and Actions on this task, with shortcuts and a chip. */
export const VpsPalette: Story = {
  name: "VPS palette",
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen context="in this task" />,
  play: async () => {
    const dialog = await dialogOf();
    const view = within(dialog);
    await expect(view.getByRole("menu", { name: "Results" })).toBeInTheDocument();
    for (const section of ["Navigation", "Create", "Actions on this task"]) {
      await expect(view.getByRole("group", { name: section })).toBeInTheDocument();
    }
    // The shortcut is in the accessible name, as the menu does it.
    await expect(
      view.getByRole("menuitem", { name: "Go to Inbox G then I" }),
    ).toBeInTheDocument();
    await expect(view.getByRole("menuitem", { name: "New task C" })).toBeInTheDocument();
    // The panel fades in within motion.fast, so wait until the chip is opaque.
    await waitFor(
      () => expect(view.getByText("in this task")).toBeVisible(),
      exitTimeout,
    );
  },
};

export const Open: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen />,
  play: async () => {
    const dialog = await dialogOf();
    await settled(dialog);
    await expect(options(dialog).length).toBeGreaterThan(10);
  },
};

export const WithContext: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen context="in this task" />,
};

/** A query that matches nothing: the empty state shows and a status message announces it. */
export const Empty: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen defaultQuery="zzz" />,
  play: async () => {
    const dialog = await dialogOf();
    const view = within(dialog);
    await expect(view.getAllByText("No results for “zzz”").length).toBeGreaterThan(0);
    const status = view.getByRole("status");
    await waitFor(() => expect(status).toHaveTextContent("No results for “zzz”"));
    await expect(view.queryByRole("group")).not.toBeInTheDocument();
  },
};

/** Typing filters by contains, ignoring case; a section with no match goes, header and all. */
export const Filtering: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen />,
  play: async () => {
    const dialog = await dialogOf();
    const field = await settled(dialog);
    const view = within(dialog);
    enter(field, "GO TO");
    await waitFor(() => expect(options(dialog)).toHaveLength(5));
    await expect(view.queryByRole("group", { name: "Create" })).not.toBeInTheDocument();
    enter(field, "");
    enter(field, "ESTIM");
    await waitFor(() => expect(options(dialog)).toHaveLength(1));
    await waitFor(
      () => expect(view.getByRole("menuitem", { name: "Set estimate E" })).toBeVisible(),
      exitTimeout,
    );
    enter(field, "");
    enter(field, "xyz");
    await waitFor(() =>
      expect(view.getByRole("status")).toHaveTextContent("No results for “xyz”"),
    );
    enter(field, "");
    await waitFor(() => expect(options(dialog).length).toBeGreaterThan(10));
  },
};

/** Arrow keys move through the results with focus staying in the field; Enter runs one. */
/**
 * The app ranks the items (`filter={false}`): letters with gaps match, the best match comes
 * first and is the active item, and Enter runs it. The footer shows the keys.
 */
export const FuzzyFilter: Story = {
  parameters: { layout: "padded" },
  render: () => <FuzzyPalette onAction={onRun} />,
  play: async ({ canvasElement }) => {
    onRun.mockClear();
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: "Open palette with fuzzy search",
      }),
    );
    const dialog = await dialogOf();
    const field = await settled(dialog);
    const view = within(dialog);
    await expect(view.getByText("move")).toBeVisible();
    enter(field, "gin");
    await waitFor(() =>
      expect(view.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
        "Go to Inbox",
        "Go to Invoices",
      ]),
    );
    await waitFor(() =>
      expect(field).toHaveAttribute(
        "aria-activedescendant",
        view.getByRole("menuitem", { name: "Go to Inbox" }).id,
      ),
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(onRun).toHaveBeenCalledWith("inbox"));
  },
};

export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen />,
  play: async ({ canvasElement }) => {
    const dialog = await dialogOf();
    const field = await settled(dialog);
    const active = () => field.getAttribute("aria-activedescendant") ?? "";
    const label = () => document.getElementById(active())?.textContent ?? "";
    // The arrow keys move a virtual focus: it is in the field, and the field names the item.
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(label()).toContain("Go to Inbox"));
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(label()).toContain("Go to My Work"));
    await expect(field).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(label()).toContain("Go to Inbox"));
    await expect(field).toHaveFocus();

    // Enter runs the focused result and closes the palette.
    enter(field, "new task");
    await waitFor(() => expect(options(dialog)).toHaveLength(1));
    // Typing focuses the first match, so Enter has something to run.
    await waitFor(() => expect(label()).toContain("New task"));
    await userEvent.keyboard("{Enter}");
    await waitFor(
      () => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
      exitTimeout,
    );
    await expect(within(canvasElement).getByTestId("last-action")).toHaveTextContent(
      "Ran: new-task.",
    );
  },
};

/** Focus is trapped inside, Escape closes, and focus returns to the button that opened it. */
export const FocusTrapAndReturn: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher context="in this task" />,
  play: async ({ canvasElement }) => {
    const opener = within(canvasElement).getByRole("button", {
      name: "Open command palette",
    });
    opener.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await dialogOf();
    await settled(dialog);
    // Tab goes round inside the dialog and never reaches the page behind it.
    for (let step = 0; step < 6; step++) {
      await userEvent.tab();
      await expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await userEvent.tab({ shift: true });
    await expect(dialog.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(
      () => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
      exitTimeout,
    );
    // React Aria puts focus back on the next frame after the palette is gone.
    await waitFor(() => expect(opener).toHaveFocus());
  },
};

/** Escape clears typed text first, and closes when the field is empty. */
export const EscapeCloses: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen />,
  play: async () => {
    const dialog = await dialogOf();
    const field = await settled(dialog);
    enter(field, "plan");
    await userEvent.keyboard("{Escape}");
    await expect(field).toHaveValue("");
    await expect(within(document.body).getByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(
      () => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
      exitTimeout,
    );
  },
};

/** The chip comes off by its button, and by Backspace in an empty field, never when typing. */
export const ContextChipRemoval: Story = {
  parameters: { layout: "padded" },
  render: () => <PaletteLauncher defaultOpen context="in this task" />,
  play: async ({ canvasElement }) => {
    const state = within(canvasElement).getByTestId("context-state");
    const dialog = await dialogOf();
    const view = within(dialog);
    const field = await settled(dialog);
    await expect(state).toHaveTextContent("Context: in this task.");

    // Backspace with text in the field is the field's: the chip stays.
    enter(field, "a");
    fireEvent.keyDown(field, { key: "Backspace" });
    await expect(state).toHaveTextContent("Context: in this task.");
    enter(field, "");
    // Backspace in the empty field removes it.
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(state).toHaveTextContent("No context chip."));
    await expect(view.queryByText("in this task")).not.toBeInTheDocument();
    await expect(field).toHaveFocus();

    // The button removes it too: close, open again (the chip is back), press it.
    await userEvent.keyboard("{Escape}");
    await waitFor(
      () => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
      exitTimeout,
    );
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Open command palette" }),
    );
    const again = await dialogOf();
    await settled(again);
    await userEvent.click(
      within(again).getByRole("button", { name: "Remove context: in this task" }),
    );
    await waitFor(() => expect(state).toHaveTextContent("No context chip."));
    await expect(within(again).getByRole("searchbox")).toHaveFocus();
  },
};

/** Mod+K on a PC opens the palette; the other modifier, and the other key, do not. */
export const ShortcutOnPc: Story = {
  name: "Shortcut (Ctrl+K)",
  parameters: { layout: "padded" },
  render: () => <ShortcutPalette platform="other" />,
  play: async ({ canvasElement }) => {
    const state = within(canvasElement).getByTestId("open-state");
    await userEvent.keyboard("{Meta>}k{/Meta}");
    await nextFrames();
    await expect(state).toHaveTextContent("Closed.");
    await userEvent.keyboard("{Control>}k{/Control}");
    await settled(await dialogOf());
    await expect(state).toHaveTextContent("Open.");
    // While it is open the shortcut does nothing new, and Escape closes it.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(state).toHaveTextContent("Closed."));
  },
};

/** Mod+K on a Mac is Command K, and Control K is left to the text field. */
export const ShortcutOnMac: Story = {
  name: "Shortcut (⌘K)",
  parameters: { layout: "padded" },
  render: () => <ShortcutPalette platform="mac" />,
  play: async ({ canvasElement }) => {
    const state = within(canvasElement).getByTestId("open-state");
    await userEvent.keyboard("{Control>}k{/Control}");
    await nextFrames();
    await expect(state).toHaveTextContent("Closed.");
    await userEvent.keyboard("{Meta>}k{/Meta}");
    await settled(await dialogOf());
    await expect(state).toHaveTextContent("Open.");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(state).toHaveTextContent("Closed."));
  },
};
