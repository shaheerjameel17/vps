import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  Combobox,
  DatePicker,
  Dialog,
  SegmentedControl,
  Select,
  TextField,
  type DialogProps,
} from "@vps/ui";
import { dialogSizes, isAnotherModalOpen } from "@vps/ui/internal";
import { expect, fn, spyOn, userEvent, waitFor, within } from "storybook/test";
import {
  DeleteProjectDialog,
  DialogPage,
  EditTaskDialog,
  longBody,
  LongDialog,
} from "./Dialog";

const meta = {
  title: "Components/Dialog",
  component: Dialog,
  args: {
    title: "Rename project",
    description: "The project key stays the same.",
    size: "md",
    children: "Everyone on the project sees the new name.",
  },
  argTypes: {
    title: { control: "text" },
    description: { control: "text" },
    size: { control: "inline-radio", options: dialogSizes },
    children: { control: "text" },
    footer: { control: false },
    trigger: { control: false },
    isOpen: { control: false },
    defaultOpen: { control: false },
    onOpenChange: { control: false },
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = () => within(document.body);
/** A busy or background page runs the exit fade late. */
const exit = { timeout: 5000 };
const gone = (role: "dialog" | "alertdialog") =>
  waitFor(() => expect(body().queryByRole(role)).not.toBeInTheDocument(), exit);
/** The scrim is the overlay the panel sits in. */
const scrimOf = (dialog: HTMLElement) =>
  dialog.closest<HTMLElement>(".vps-dialog__overlay") as HTMLElement;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <DialogPage />,
};

/** Change the title, description, size and body; the button opens the dialog. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <Dialog
      {...args}
      trigger={<Button>Open dialog</Button>}
      footer={(close) => (
        <>
          <Button onPress={close}>Cancel</Button>
          <Button variant="primary" onPress={close}>
            Save
          </Button>
        </>
      )}
    />
  ),
};

const sized = (size: (typeof dialogSizes)[number]): Story => ({
  parameters: { layout: "padded" },
  args: { size },
  render: (args) => (
    <Dialog
      {...args}
      defaultOpen
      footer={(close) => <Button onPress={close}>Done</Button>}
    />
  ),
  play: async () => {
    const dialog = await body().findByRole("dialog", { name: "Rename project" });
    await expect(dialog).toHaveAccessibleDescription("The project key stays the same.");
    await expect(dialog.parentElement).toHaveAttribute("data-size", size);
    // Focus is on the dialog, not on a button, so no tooltip pops up as it opens.
    await waitFor(() => expect(dialog).toHaveFocus());
    await expect(document.querySelector(".vps-tooltip")).toBeNull();
  },
});

export const Small: Story = sized("sm");
export const Medium: Story = sized("md");
export const Large: Story = sized("lg");

const people = [
  { id: "mara", label: "Mara Quill" },
  { id: "tobin", label: "Tobin Vale" },
];

/** A dialog that a button opens, with the given fields as its body. */
const withBody = (children: DialogProps["children"]): Story["render"] =>
  function BodyDialog() {
    return (
      <Dialog
        title="New project"
        description="Everyone on the team can see it."
        trigger={<Button>New project</Button>}
        footer={(close) => <Button onPress={close}>Cancel</Button>}
      >
        {children}
      </Dialog>
    );
  };

/** Opens the dialog with the keyboard, checks where the focus is, and closes it again. */
const focusGoesTo =
  (target: (dialog: HTMLElement) => HTMLElement): NonNullable<Story["play"]> =>
  async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "New project" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    // The name and the description are the dialog's own, so a screen reader still says
    // both as the focus enters it.
    const dialog = await body().findByRole("dialog", { name: "New project" });
    await expect(dialog).toHaveAccessibleDescription("Everyone on the team can see it.");
    await waitFor(() => expect(target(dialog)).toHaveFocus());
    // Focus alone opens no list, calendar or tooltip.
    await expect(
      document.querySelector("[role=listbox], [role=grid], .vps-popover, .vps-tooltip"),
    ).toBeNull();
    // So one Escape closes the dialog.
    await userEvent.keyboard("{Escape}");
    await gone("dialog");
    await waitFor(() => expect(trigger).toHaveFocus());
  };

const field = (role: string, name: string) => (dialog: HTMLElement) =>
  within(dialog).getByRole(role, { name });

/** The focus goes to the first field, so that a person can type at once. */
export const FocusFirstField: Story = {
  name: "Focus: first field",
  parameters: { layout: "padded" },
  render: withBody(
    <>
      <Button>Use a template</Button>
      <TextField label="Name" />
      <TextField label="Code" />
    </>,
  ),
  play: focusGoesTo(field("textbox", "Name")),
};

/** Without a field the focus is on the dialog. */
export const FocusNoFields: Story = {
  name: "Focus: no fields",
  parameters: { layout: "padded" },
  render: withBody("Projects start as a draft."),
  play: focusGoesTo((dialog) => dialog),
};

/** A disabled or read-only field is passed over. */
export const FocusDisabledFirst: Story = {
  name: "Focus: disabled first field",
  parameters: { layout: "padded" },
  render: withBody(
    <>
      <TextField label="Client" defaultValue="Acorn Books" isDisabled />
      <Select label="Owner" options={people} isDisabled />
      <TextField label="Number" defaultValue="P-104" isReadOnly />
      <TextField label="Name" />
    </>,
  ),
  play: focusGoesTo(field("textbox", "Name")),
};

/** A choice that is already made is passed over, so that a person can type at once. */
export const FocusAfterChoice: Story = {
  name: "Focus: choice before the first field",
  parameters: { layout: "padded" },
  render: withBody(
    <>
      <SegmentedControl
        aria-label="Kind"
        items={[
          { id: "client", label: "For a client" },
          { id: "internal", label: "Internal" },
        ]}
      />
      <TextField label="Name" />
    </>,
  ),
  play: focusGoesTo(field("textbox", "Name")),
};

/** A field that asks for the focus gets it. */
export const FocusAutoFocus: Story = {
  name: "Focus: autoFocus",
  parameters: { layout: "padded" },
  render: withBody(
    <>
      <TextField label="Name" />
      {/* eslint-disable-next-line jsx-a11y/no-autofocus -- the case under test */}
      <TextField label="Code" autoFocus />
    </>,
  ),
  play: focusGoesTo(field("textbox", "Code")),
};

/** A Combobox gets the focus with its list closed. */
export const FocusCombobox: Story = {
  name: "Focus: Combobox first",
  parameters: { layout: "padded" },
  render: withBody(
    <>
      <Combobox label="Client" items={people} />
      <TextField label="Name" />
    </>,
  ),
  play: focusGoesTo(field("combobox", "Client")),
};

/** So does a Select. */
export const FocusSelect: Story = {
  name: "Focus: Select first",
  parameters: { layout: "padded" },
  render: withBody(
    <>
      <Select label="Owner" options={people} defaultSelectedKey="mara" />
      <TextField label="Name" />
    </>,
  ),
  play: focusGoesTo((dialog) => within(dialog).getByRole("button", { name: /Owner/ })),
};

/** And the first part of a date. */
export const FocusDatePicker: Story = {
  name: "Focus: DatePicker first",
  parameters: { layout: "padded" },
  render: withBody(
    <>
      <DatePicker label="Starts on" />
      <TextField label="Name" />
    </>,
  ),
  play: focusGoesTo(
    (dialog) => within(dialog).getAllByRole("spinbutton")[0] as HTMLElement,
  ),
};

/** On a touch screen the focus stays on the dialog, so that no keyboard covers it. */
export const FocusOnTouch: Story = {
  name: "Focus: touch screen",
  parameters: { layout: "padded" },
  render: withBody(<TextField label="Name" />),
  play: async (context) => {
    const asked = window.matchMedia.bind(window);
    const touch = spyOn(window, "matchMedia").mockImplementation((query) =>
      query === "(pointer: coarse)"
        ? ({ ...asked(query), matches: true } as MediaQueryList)
        : asked(query),
    );
    try {
      await focusGoesTo((dialog) => dialog)(context);
    } finally {
      touch.mockRestore();
    }
  },
};

/** Header, body and footer actions. Focus is trapped, Escape closes and focus returns. */
export const Composed: Story = {
  parameters: { layout: "padded" },
  render: () => <EditTaskDialog />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Edit task" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await body().findByRole("dialog", { name: "Edit task" });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    for (let step = 0; step < 12; step++) {
      await userEvent.tab();
      await expect(dialog.contains(document.activeElement)).toBe(true);
    }
    for (let step = 0; step < 3; step++) {
      await userEvent.tab({ shift: true });
      await expect(dialog.contains(document.activeElement)).toBe(true);
    }
    // Page-wide shortcuts, such as Mod+K, can tell that a modal is open.
    await expect(isAnotherModalOpen()).toBe(true);
    // Away from any button with a tooltip, whose Escape closes the tooltip first.
    within(dialog).getByRole("textbox", { name: "Title" }).focus();
    await userEvent.keyboard("{Escape}");
    await gone("dialog");
    await expect(isAnotherModalOpen()).toBe(false);
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

const onSave = fn();

/** The close button, a footer action and a press on the scrim each close a dialog. */
export const Closing: Story = {
  parameters: { layout: "padded" },
  render: () => <EditTaskDialog onSave={onSave} />,
  play: async ({ canvasElement }) => {
    onSave.mockClear();
    const trigger = within(canvasElement).getByRole("button", { name: "Edit task" });
    const open = async () => {
      await userEvent.click(trigger);
      return body().findByRole("dialog", { name: "Edit task" });
    };

    let dialog = await open();
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await gone("dialog");
    await waitFor(() => expect(trigger).toHaveFocus());

    dialog = await open();
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await gone("dialog");
    await expect(onSave).toHaveBeenCalledTimes(1);

    dialog = await open();
    // A press inside the panel is not a press on the scrim.
    await userEvent.click(within(dialog).getByRole("heading", { name: "Edit task" }));
    await expect(body().getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(scrimOf(dialog));
    await gone("dialog");
    await expect(onSave).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

const onDelete = fn();

/** An alertdialog: Cancel first, and neither Escape nor the scrim runs the action. */
export const DestructiveConfirm: Story = {
  name: "Destructive confirm",
  parameters: { layout: "padded" },
  render: () => <DeleteProjectDialog onAction={onDelete} />,
  play: async ({ canvasElement }) => {
    onDelete.mockClear();
    const trigger = within(canvasElement).getByRole("button", {
      name: "Delete project…",
    });
    const open = async () => {
      await userEvent.click(trigger);
      const dialog = await body().findByRole("alertdialog", { name: "Delete project?" });
      await waitFor(() =>
        expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus(),
      );
      return dialog;
    };

    let dialog = await open();
    await expect(dialog).toHaveAccessibleDescription(/cannot be undone/);
    await userEvent.click(scrimOf(dialog));
    await expect(body().getByRole("alertdialog")).toBeInTheDocument();
    // jsdom moves focus on the press; the dialog's focus scope takes it back.
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    await userEvent.keyboard("{Escape}");
    await gone("alertdialog");
    await waitFor(() => expect(trigger).toHaveFocus());

    // Enter on the first focus is Cancel.
    await open();
    await userEvent.keyboard("{Enter}");
    await gone("alertdialog");
    await expect(onDelete).not.toHaveBeenCalled();

    dialog = await open();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete project" }));
    await gone("alertdialog");
    await expect(onDelete).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

let finish: () => void = () => {};
const slow = fn(
  () =>
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
);

/** While the action runs the button is busy and the dialog cannot be left. */
export const ConfirmPending: Story = {
  name: "Confirm pending",
  parameters: { layout: "padded" },
  render: () => <DeleteProjectDialog onAction={slow} />,
  play: async ({ canvasElement }) => {
    slow.mockClear();
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Delete project…" }),
    );
    const dialog = await body().findByRole("alertdialog");
    const action = within(dialog).getByRole("button", { name: "Delete project" });
    await userEvent.click(action);
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toBeDisabled());
    await userEvent.click(action);
    await userEvent.keyboard("{Escape}");
    await expect(body().getByRole("alertdialog")).toBeInTheDocument();
    await expect(slow).toHaveBeenCalledTimes(1);
    finish();
    await gone("alertdialog");
    // React Aria's announcement of the busy button names it by nodes that are now gone,
    // and stays for some seconds; axe would report that leftover.
    document.querySelector("[data-live-announcer]")?.remove();
  },
};

const failing = fn(() =>
  Promise.reject(new Error("Could not delete project. Try again.")),
);

/** A rejecting action keeps the dialog open, clears pending, and shows an alert inside it. */
export const ConfirmError: Story = {
  name: "Confirm error",
  parameters: { layout: "padded" },
  render: () => <DeleteProjectDialog onAction={failing} />,
  play: async ({ canvasElement }) => {
    failing.mockClear();
    const trigger = within(canvasElement).getByRole("button", {
      name: "Delete project…",
    });
    await userEvent.click(trigger);
    const dialog = await body().findByRole("alertdialog", { name: "Delete project?" });
    const action = within(dialog).getByRole("button", { name: "Delete project" });
    await userEvent.click(action);
    const alert = await within(dialog).findByRole("alert");
    await expect(alert).toHaveTextContent("Could not delete project. Try again.");
    await expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeEnabled();
    await expect(action).not.toHaveAttribute("aria-disabled", "true");
    await expect(dialog).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await gone("alertdialog");
    await waitFor(() => expect(trigger).toHaveFocus());
    document.querySelector("[data-live-announcer]")?.remove();
  },
};

const focusables = [
  ["Filter", "Show only open items"],
  ["More actions", "More actions"],
] as const;

/**
 * Tooltip, menu, select and popover open inside the dialog, and Escape closes each before
 * the dialog. That they are drawn above it is checked in Components/Overlay stacking.
 */
export const OverlaysInside: Story = {
  name: "Overlays inside",
  parameters: { layout: "padded" },
  render: () => <EditTaskDialog />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Edit task" }),
    );
    const dialog = await body().findByRole("dialog", { name: "Edit task" });
    const view = within(dialog);
    const closed = (selector: string) =>
      waitFor(() => expect(document.querySelector(selector)).toBeNull(), exit);

    // Tooltips: keyboard focus opens them at once.
    await userEvent.tab();
    for (const [name, text] of focusables) {
      const button = view.getByRole("button", { name });
      for (let step = 0; step < 12 && document.activeElement !== button; step++) {
        await userEvent.tab();
      }
      // Read from the page: React Aria hides what is outside the modal from role queries,
      // and a tooltip is read through its trigger's description.
      await waitFor(() =>
        expect(document.querySelector(".vps-tooltip")).toHaveTextContent(text),
      );
      await expect(button).toHaveAccessibleDescription(text);
      await userEvent.keyboard("{Escape}");
      await closed(".vps-tooltip");
      await expect(dialog).toBeInTheDocument();
    }

    // Menu.
    await userEvent.click(view.getByRole("button", { name: "More actions" }));
    await body().findByRole("menuitem", { name: "Duplicate" });
    await userEvent.keyboard("{Escape}");
    await closed("[role=menu]");

    // Select.
    await userEvent.click(view.getByRole("button", { name: /Owner/ }));
    await body().findByRole("option", { name: "Tobin Vale" });
    await userEvent.keyboard("{Escape}");
    await closed("[role=listbox]");

    // Popover.
    await userEvent.click(view.getByRole("button", { name: "About" }));
    await body().findByRole("dialog", { name: "About this task" });
    await userEvent.keyboard("{Escape}");
    await closed(".vps-popover");

    await expect(dialog).toBeInTheDocument();
  },
};

/** A long body scrolls inside the panel, and the page behind does not scroll. */
export const LongBody: Story = {
  name: "Long body",
  parameters: { layout: "padded" },
  render: () => <LongDialog />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Read terms" }),
    );
    const dialog = await body().findByRole("dialog");
    await expect(within(dialog).getByText(longBody[0] as string)).toBeInTheDocument();
    // Scroll lock, while it is open and not after.
    await expect(document.documentElement.style.overflow).toBe("hidden");
    await userEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    await gone("dialog");
    await waitFor(() =>
      expect(document.documentElement.style.overflow).not.toBe("hidden"),
    );
  },
};

/** The body of a long dialog is a tab stop that scrolls. Needs layout. */
export const LongBodyScrolls: Story = {
  name: "Long body scrolls",
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom: "Needs layout: jsdom has none, so nothing is ever taller than its box.",
  },
  render: () => <LongDialog />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Read terms" }),
    );
    const dialog = await body().findByRole("dialog");
    const region = await within(dialog).findByRole("group", {
      name: "Terms of the engagement, content",
    });
    await expect(region).toHaveAttribute("tabindex", "0");
    await expect(region.scrollHeight).toBeGreaterThan(region.clientHeight);
    // The panel stays inside the window; the title and the action stay on screen.
    const panel = dialog.parentElement as HTMLElement;
    await waitFor(() => {
      const box = panel.getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    });
    // The panel fades in, so wait until it is opaque.
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Done" })).toBeVisible(),
    );
  },
};
