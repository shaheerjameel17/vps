import type { Meta, StoryObj } from "@storybook/react-vite";
import { FormDialog, TextField } from "@vps/ui";
import { dialogSizes } from "@vps/ui/internal";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { FormDialogPage, NewClientDialog } from "./FormDialog";

const meta = {
  title: "Components/Form dialog",
  component: FormDialog,
  args: {
    title: "New client",
    description: "You can add their projects later.",
    size: "md",
    actionLabel: "Create client",
    cancelLabel: "Cancel",
    errorMessage: "",
    isPending: false,
    isDanger: false,
    defaultOpen: true,
    onSubmit: (event) => event.preventDefault(),
    children: <TextField label="Name" name="name" defaultValue="Acorn Books" />,
  },
  argTypes: {
    size: { control: "inline-radio", options: dialogSizes },
    children: { control: false },
    trigger: { control: false },
    isOpen: { control: false },
    defaultOpen: { control: false },
    onOpenChange: { control: false },
    onSubmit: { control: false },
    ref: { control: false },
    noValidate: { control: false },
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof FormDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = () => within(document.body);
const gone = () =>
  waitFor(() => expect(body().queryByRole("dialog")).not.toBeInTheDocument(), {
    timeout: 5000,
  });

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  args: { defaultOpen: false },
  render: () => <FormDialogPage />,
};

export const Playground: Story = {};

/** The form as a whole was refused: an alert above the fields. */
export const Refused: Story = {
  args: { errorMessage: "There is already a client with this name." },
};

export const Pending: Story = { args: { isPending: true } };

/** For a form that takes something away. The focus is still in the field. */
export const Danger: Story = {
  args: {
    title: "Cancel project",
    description: "Its open work ends on this day.",
    actionLabel: "Cancel project",
    cancelLabel: "Keep project",
    isDanger: true,
    children: <TextField label="Reason" name="reason" />,
  },
  play: async () => {
    const dialog = await body().findByRole("dialog", { name: "Cancel project" });
    await waitFor(() =>
      expect(within(dialog).getByRole("textbox", { name: "Reason" })).toHaveFocus(),
    );
    await expect(
      within(dialog).getByRole("button", { name: "Cancel project" }),
    ).toHaveAttribute("data-variant", "danger");
  },
};

const save = fn<(values: Record<string, unknown>) => Promise<unknown>>();

/**
 * By keyboard from opening to closing. A refused submit keeps what was typed and says why; the
 * next one goes through. Enter in a field is checked in browser-tests/form-dialog.run.tsx:
 * the simulated keyboard here does not submit a form by a button outside it.
 */
export const RefusedThenSaved: Story = {
  name: "Refused, then saved",
  render: () => <NewClientDialog onSave={save} />,
  play: async ({ canvasElement }) => {
    save.mockReset();
    save.mockRejectedValueOnce(new Error("There is already a client with this name."));
    save.mockResolvedValueOnce(undefined);
    const trigger = within(canvasElement).getByRole("button", { name: "New client" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await body().findByRole("dialog", { name: "New client" });
    const name = within(dialog).getByRole("textbox", { name: "Name" });
    await waitFor(() => expect(name).toHaveFocus());
    await userEvent.keyboard("Acorn Books");
    await userEvent.tab();
    await userEvent.keyboard("Leeds");
    await userEvent.tab();
    await userEvent.tab();
    const action = within(dialog).getByRole("button", { name: "Create client" });
    await expect(action).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "There is already a client with this name.",
    );
    await expect(name).toHaveValue("Acorn Books");
    await expect(within(dialog).getByRole("textbox", { name: "City" })).toHaveValue(
      "Leeds",
    );

    await userEvent.click(action);
    await gone();
    await expect(save.mock.calls).toEqual([
      [{ name: "Acorn Books", city: "Leeds" }],
      [{ name: "Acorn Books", city: "Leeds" }],
    ]);
    await waitFor(() => expect(trigger).toHaveFocus());
    document.querySelector("[data-live-announcer]")?.remove();
  },
};

/** Cancel and Escape close the dialog, and nothing is submitted. */
export const Cancelled: Story = {
  render: () => <NewClientDialog onSave={save} />,
  play: async ({ canvasElement }) => {
    save.mockReset();
    const trigger = within(canvasElement).getByRole("button", { name: "New client" });
    await userEvent.click(trigger);
    await userEvent.click(await body().findByRole("button", { name: "Cancel" }));
    await gone();
    await userEvent.click(trigger);
    await body().findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await gone();
    await expect(save).not.toHaveBeenCalled();
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
