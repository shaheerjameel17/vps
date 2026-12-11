import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Button, Dialog, Select } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { FieldFrame } from "./component-page";
import { SelectPage, SelectStateMatrix, statusOptions } from "./Select";

/** A field fills the width it is given, as in a form. */
const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const meta = {
  title: "Components/Select",
  component: Select,
  args: {
    label: "Status",
    description: "Where the task is now.",
    errorMessage: "Choose a status.",
    placeholder: "Select a status",
    options: statusOptions,
    onSelectionChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    placeholder: { control: "text" },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SelectPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <SelectStateMatrix />,
};

/** The list held open, with a chosen item, icons, and a disabled item. */
export const Open: Story = {
  args: { defaultOpen: true, defaultSelectedKey: "doing" },
  decorators: [
    (Story) => (
      <div style={{ minBlockSize: "var(--size-overlay-dialog-sm)" }}>
        <FieldFrame>
          <Story />
        </FieldFrame>
      </div>
    ),
  ],
};

/** Enter opens the list, arrows move, Enter chooses, Escape closes with focus kept. */
export const KeyboardWalkthrough: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /Status/ });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();
    // Focus starts on the first item, so one arrow reaches the second.
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith("doing"));
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    // React Aria puts focus back on the frame after the overlay is gone.
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await within(document.body).findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

export const InsideDialog: Story = {
  parameters: { layout: "padded" },
  render: function DialogStory() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onPress={() => setOpen(true)}>Edit status</Button>
        <Dialog isOpen={open} onOpenChange={setOpen} title="Edit status">
          <Select label="Status" placeholder="Select a status" options={statusOptions} />
        </Dialog>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await userEvent.click(view.getByRole("button", { name: "Edit status" }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Edit status",
    });

    const trigger = within(dialog).getByRole("button", { name: /Status/ });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();

    // First Escape closes the popover, leaving the dialog open.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(
      within(document.body).getByRole("dialog", { name: "Edit status" }),
    ).toBeInTheDocument();

    // Reopen and pick a value.
    await userEvent.keyboard("{Enter}");
    await within(document.body).findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(trigger).toHaveTextContent(/In progress/);

    // Second Escape closes the dialog.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Edit status" }),
      ).toBeNull(),
    );
  },
};
