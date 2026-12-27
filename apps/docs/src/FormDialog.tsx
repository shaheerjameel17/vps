// Components / Form dialog (PLT-176). The usage page, and the example the stories share.
import { Button, FormDialog, space, TextField, type FormDialogProps } from "@vps/ui";
import { useState } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";

type Shared = Partial<Omit<FormDialogProps, "onSubmit">>;

/** What an app does around a FormDialog: it saves, shows what went wrong, and closes. */
export function NewClientDialog({
  onSave,
  ...props
}: Shared & { onSave: (values: Record<string, unknown>) => Promise<unknown> }) {
  const [isOpen, setOpen] = useState(false);
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <FormDialog
      title="New client"
      description="You can add their projects later."
      trigger={<Button>New client</Button>}
      isOpen={isOpen}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
      actionLabel="Create client"
      isPending={isPending}
      errorMessage={error}
      onSubmit={(event) => {
        event.preventDefault();
        setPending(true);
        onSave(Object.fromEntries(new FormData(event.currentTarget)))
          .then(
            () => setOpen(false),
            (refused: Error) => setError(refused.message),
          )
          .finally(() => setPending(false));
      }}
      {...props}
    >
      <TextField label="Name" name="name" />
      <TextField label="City" name="city" />
    </FormDialog>
  );
}

/** One look of the dialog, opened by its own button. */
function Example({ label, ...props }: Shared & { label: string }) {
  return (
    <FormDialog
      title="New client"
      actionLabel="Create client"
      trigger={<Button>{label}</Button>}
      onSubmit={(event) => event.preventDefault()}
      {...props}
    >
      <TextField label="Name" name="name" defaultValue="Acorn Books" />
    </FormDialog>
  );
}

const row = { display: "flex", flexWrap: "wrap", gap: space["8"] } as const;

export function FormDialogPage() {
  return (
    <UsagePage
      title="Form dialog"
      summary="A Dialog that is one form: its fields, what went wrong, Cancel and one action."
      links="Linear ENG-006 §8, §14.3, §16, §19.5 · ADR-013 · PLT-176"
      purposeNote="Use it to create or change one thing without leaving the page. A dialog with several actions, or with none, is a Dialog. A question before something is lost is a ConfirmDialog."
      purpose={<NewClientDialog onSave={() => Promise.resolve()} />}
      anatomy={[
        ["Panel, title, description", "Those of Dialog, with the same sizes."],
        ["Error", "A danger InlineAlert above the fields, from errorMessage."],
        ["Fields", "The children, one below the other, space.16 apart."],
        ["Cancel", "cancelLabel. Closes the dialog without a submit."],
        ["Action", "actionLabel. The primary button, or a danger one with isDanger."],
      ]}
      variantsNote="Three sizes, as in Dialog, and a danger look for a form that takes something away."
      variants={
        <div style={row}>
          <Example label="Size sm" size="sm" />
          <Example label="Size md" />
          <Example label="Size lg" size="lg" />
          <Example
            label="Danger"
            title="Cancel project"
            actionLabel="Cancel project"
            cancelLabel="Keep project"
            isDanger
          />
        </div>
      }
      statesNote="The app holds the state. isPending shows the action as busy, and errorMessage says why the form was refused. The fields keep what was typed."
      states={
        <div style={row}>
          <Example label="Pending" isPending />
          <Example
            label="Refused"
            errorMessage="There is already a client with this name."
          />
        </div>
      }
      keyboard={[
        ["Enter", "In a field, submits the form."],
        ["Tab, Shift + Tab", "Move through the dialog. Focus does not leave it."],
        [
          "Esc",
          "Closes the dialog without a submit. An open list or calendar closes first.",
        ],
      ]}
      accessibility={[
        "The dialog opens with the focus in its first field, as every Dialog does.",
        "The error is announced as it appears (role=alert), and the focus stays where it was.",
        "While the action is busy, a second submit does nothing, by Enter or by the button.",
        "A form of the page around the dialog does not hear the submit.",
      ]}
      doItems={[
        "Name the action on the button: Create client, not OK.",
        "Close the dialog when the work is done, not before.",
        "Say in the error what to do about it.",
      ]}
      dontItems={[
        "Do not empty the fields when the server refuses.",
        "Do not add a second action. Use a Dialog for that.",
      ]}
      stylesheets={[stylesheetOf("FormDialog"), stylesheetOf("Dialog")]}
    />
  );
}
