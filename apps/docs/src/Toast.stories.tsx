import type { Meta, StoryObj } from "@storybook/react-vite";
import { calloutTones, ToastSurface } from "@vps/ui/internal";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { ToastDemo, ToastOverDialog, ToastPage } from "./Toast";

const meta = {
  title: "Components/Toast",
  component: ToastSurface,
  args: {
    tone: "success",
    title: "Task archived",
    description: "It is in the archive for 30 days.",
  },
  argTypes: {
    tone: { control: "inline-radio", options: calloutTones },
    title: { control: "text" },
    description: { control: "text" },
    action: { control: "object" },
    onDismiss: { control: false },
  },
} satisfies Meta<typeof ToastSurface>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = () => within(document.body);
const button = (name: string) => body().getByRole("button", { name });
const toasts = () => body().queryAllByRole("alertdialog");
const toast = (name: string) => body().findByRole("alertdialog", { name });
const log = () => body().getByRole("log");

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ToastPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

const demo: Story = { parameters: { layout: "padded" }, render: () => <ToastDemo /> };

/** A toast is announced politely and leaves focus where it was. */
export const AnnouncedWithoutFocus: Story = {
  ...demo,
  play: async () => {
    await expect(log()).toHaveAttribute("aria-live", "polite");
    await expect(log()).toBeEmptyDOMElement();
    const save = button("Save");
    save.focus();
    await userEvent.keyboard("{Enter}");
    const shown = await toast("Error: Could not save");
    await expect(shown).toHaveAccessibleDescription(
      "Check your connection and try again.",
    );
    await expect(log()).toHaveTextContent(
      "Error: Could not save. Check your connection and try again.",
    );
    await expect(save).toHaveFocus();
    await expect(body().queryByRole("alert")).toBeNull();
  },
};

/** F6 reaches the region, Tab walks it, and closing the last toast gives focus back. */
export const Keyboard: Story = {
  ...demo,
  play: async () => {
    const trigger = button("Archive task");
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const shown = await toast("Success: Task archived");
    await userEvent.keyboard("{F6}");
    const region = body().getByRole("region", { name: "1 notification." });
    await waitFor(() => expect(region).toHaveFocus());
    await userEvent.tab();
    await expect(shown).toHaveFocus();
    await userEvent.tab();
    await expect(within(shown).getByRole("button", { name: "Undo" })).toHaveFocus();
    await userEvent.tab();
    await expect(within(shown).getByRole("button", { name: "Close" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(toasts()).toHaveLength(0));
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(log()).toBeEmptyDOMElement();
  },
};

const onUndo = fn();

export const ActionClosesTheToast: Story = {
  parameters: { layout: "padded" },
  render: () => <ToastDemo onUndo={onUndo} />,
  play: async () => {
    onUndo.mockClear();
    await userEvent.click(button("Archive task"));
    const shown = await toast("Success: Task archived");
    await userEvent.click(within(shown).getByRole("button", { name: "Undo" }));
    await expect(onUndo).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(toasts()).toHaveLength(0));
  },
};

/** Three show at once, newest first; the others return as room is made. */
export const Queue: Story = {
  ...demo,
  play: async () => {
    for (const name of ["Save", "Export", "Approve", "Log hours"]) {
      await userEvent.click(button(name));
    }
    await waitFor(() => expect(toasts()).toHaveLength(3));
    await expect(
      body().queryByRole("alertdialog", { name: /Could not save/ }),
    ).toBeNull();
    const newest = toasts()[0] as HTMLElement;
    await expect(newest).toHaveAccessibleName("Warning: Rate missing");
    await userEvent.click(within(newest).getByRole("button", { name: "Close" }));
    await expect(await toast("Error: Could not save")).toBeInTheDocument();
    await expect(toasts()).toHaveLength(3);
  },
};

/** A dialog hides the page behind it, but not the toasts over it. */
export const OverDialog: Story = {
  parameters: { layout: "padded" },
  render: () => <ToastOverDialog />,
  play: async () => {
    await userEvent.click(button("Edit rates"));
    const dialog = await body().findByRole("dialog", { name: "Edit rates" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save rates" }));
    const shown = await toast("Success: Rates saved");
    const region = shown.closest(".vps-toast-region") as HTMLElement;
    await expect(region.closest("[inert], [aria-hidden='true']")).toBeNull();
    await expect(log().closest("[inert], [aria-hidden='true']")).toBeNull();

    // F6 leaves the dialog's focus trap for the region, and the keys work there.
    await userEvent.keyboard("{F6}");
    await waitFor(() => expect(region.contains(document.activeElement)).toBe(true));
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    const close = within(shown).getByRole("button", { name: "Close" });
    await expect(close).toHaveFocus();
    // The close button's tooltip opens over the modal, not behind it.
    await expect(await body().findByRole("tooltip")).toHaveTextContent("Close");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(toasts()).toHaveLength(0));
    // The dialog is still open, and focus is back inside it.
    await expect(dialog).toBeInTheDocument();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  },
};

/** A press on a toast is not a press on the dialog's scrim. */
export const PressOverDialog: Story = {
  parameters: { layout: "padded" },
  render: () => <ToastOverDialog />,
  play: async () => {
    await userEvent.click(button("Edit rates"));
    const dialog = await body().findByRole("dialog", { name: "Edit rates" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save rates" }));
    const shown = await toast("Success: Rates saved");
    await userEvent.click(shown);
    await userEvent.click(within(shown).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(toasts()).toHaveLength(0));
    await expect(dialog).toBeInTheDocument();
  },
};

/**
 * Shows the ordinary, action, and danger toasts together. The timeout and pause contract
 * (hover, focus, waiting toasts, danger/action persistence) is verified with fake timers in
 * `apps/docs/browser-tests/toast.run.tsx` (PLT-80, PLT-112).
 */
export const TimeoutAndPause: Story = {
  ...demo,
  play: async () => {
    await userEvent.click(button("Save"));
    await userEvent.click(button("Archive task"));
    await userEvent.click(button("Export"));
    const info = await toast("Information: Export started");
    const archived = await toast("Success: Task archived");
    const failed = await toast("Error: Could not save");
    await expect(info).toBeInTheDocument();
    await expect(archived).toBeInTheDocument();
    await expect(failed).toBeInTheDocument();
  },
};

/** Above the modal on screen, not only in the markup, and apart from each other. */
export const DrawnOverDialog: Story = {
  parameters: {
    layout: "padded",
    ciSkipJsdom: "Hit testing needs layout.",
  },
  tags: ["ci-skip-jsdom"],
  render: () => <ToastOverDialog />,
  play: async () => {
    await userEvent.click(button("Edit rates"));
    const dialog = await body().findByRole("dialog", { name: "Edit rates" });
    const save = within(dialog).getByRole("button", { name: "Save rates" });
    await userEvent.click(save);
    await userEvent.click(save);
    await waitFor(() => expect(toasts()).toHaveLength(2));
    const [shown, below] = toasts() as [HTMLElement, HTMLElement];
    await waitFor(() => {
      const gap =
        below.getBoundingClientRect().top - shown.getBoundingClientRect().bottom;
      // space.8, once both have finished entering.
      expect(Math.round(gap)).toBe(8);
      const { x, y, width, height } = shown.getBoundingClientRect();
      expect(
        shown.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
      ).toBe(true);
      expect(x + width).toBeLessThanOrEqual(window.innerWidth);
      expect(y + height).toBeLessThanOrEqual(window.innerHeight);
    });
  },
};
