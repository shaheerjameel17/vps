// Components / Dialog (PLT-81). The usage page, and the examples the stories share.
import {
  Button,
  ConfirmDialog,
  type ConfirmDialogProps,
  Dialog,
  Ellipsis,
  IconButton,
  ListFilter,
  MenuItem,
  MenuTrigger,
  PopoverTrigger,
  Select,
  space,
  TextArea,
  TextField,
  Tooltip,
  Trash2,
  type DialogProps,
} from "@vps/ui";
import { DialogSurface, dialogSizes } from "@vps/ui/internal";
import { type CSSProperties, useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";

const stack: CSSProperties = { display: "grid", gap: space["12"] };

const ownerOptions = [
  { id: "mara", label: "Mara Quill" },
  { id: "tobin", label: "Tobin Vale" },
  { id: "ines", label: "Ines Harrow" },
];

/** The composed body: fields, and one of each overlay a form in a dialog may open. */
export function TaskFields() {
  return (
    <div style={stack}>
      <TextField label="Title" defaultValue="Reconcile Q3 timesheets" />
      <Select label="Owner" options={ownerOptions} defaultSelectedKey="mara" />
      <TextArea
        label="Notes"
        defaultValue="Match the signed timesheets against the statement of work."
      />
      <div style={{ display: "flex", gap: space["8"] }}>
        <Tooltip label="Show only open items">
          <Button iconStart={ListFilter} size="sm">
            Filter
          </Button>
        </Tooltip>
        <MenuTrigger
          aria-label="Task actions"
          trigger={
            <IconButton icon={Ellipsis} label="More actions" variant="ghost" size="sm" />
          }
        >
          <MenuItem id="duplicate">Duplicate</MenuItem>
          <MenuItem id="delete" icon={Trash2} isDanger>
            Delete
          </MenuItem>
        </MenuTrigger>
        <PopoverTrigger
          label="About this task"
          trigger={<Button size="sm">About</Button>}
        >
          Created from the Harbour audit plan.
        </PopoverTrigger>
      </div>
    </div>
  );
}

/** Header, body and footer actions: the composed dialog. */
export function EditTaskDialog({
  onSave,
  ...props
}: Partial<DialogProps> & { onSave?: () => void }) {
  return (
    <Dialog
      title="Edit task"
      description="Changes are saved for everyone on the project."
      trigger={<Button>Edit task</Button>}
      footer={(close) => (
        <>
          <Button onPress={close}>Cancel</Button>
          <Button
            variant="primary"
            onPress={() => {
              onSave?.();
              close();
            }}
          >
            Save
          </Button>
        </>
      )}
      {...props}
    >
      <TaskFields />
    </Dialog>
  );
}

/** The destructive confirm, opened from its own button. */
export function DeleteProjectDialog({
  onAction,
  onError,
  children,
}: {
  onAction: ConfirmDialogProps["onAction"];
  onError?: ConfirmDialogProps["onError"];
  children?: ConfirmDialogProps["children"];
}) {
  return (
    <ConfirmDialog
      title="Delete project?"
      description="Harbour audit and its 42 tasks will be removed. This cannot be undone."
      actionLabel="Delete project"
      onAction={onAction}
      onError={onError}
      trigger={<Button variant="danger">Delete project…</Button>}
    >
      {children}
    </ConfirmDialog>
  );
}

export const longBody = Array.from(
  { length: 24 },
  (_, index) =>
    `${index + 1}. The signed timesheets are matched against the statement of work before the invoice goes out.`,
);

export function LongDialog() {
  return (
    <Dialog
      title="Terms of the engagement"
      trigger={<Button>Read terms</Button>}
      footer={(close) => (
        <Button variant="primary" onPress={close}>
          Done
        </Button>
      )}
    >
      {longBody.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </Dialog>
  );
}

const widths = {
  sm: "size.overlay.dialog-sm, for a short question.",
  md: "size.overlay.dialog-md, the default.",
  lg: "size.overlay.dialog-lg, for a body with a preview area.",
} as const;

const actions = (primary: string) => (
  <>
    <Button>Cancel</Button>
    <Button variant="primary">{primary}</Button>
  </>
);

function Sizes() {
  return (
    <div style={stack}>
      {dialogSizes.map((size) => (
        <DialogSurface
          key={size}
          size={size}
          title={`Size ${size}`}
          description={widths[size]}
          onDismiss={() => {}}
          footer={actions("Save")}
        />
      ))}
    </div>
  );
}

function States() {
  const confirmFooter = (state: "ready" | "busy") => (
    <>
      <Button isDisabled={state === "busy"}>Cancel</Button>
      <Button variant="danger" isPending={state === "busy"}>
        Delete project
      </Button>
    </>
  );
  return (
    <div style={stack}>
      <SpecimenRow label="Destructive">
        <DialogSurface
          size="sm"
          title="Delete project?"
          description="This cannot be undone."
          footer={confirmFooter("ready")}
        />
      </SpecimenRow>
      <SpecimenRow label="Action pending">
        <DialogSurface
          size="sm"
          title="Delete the archive?"
          description="Cancel and Escape wait until the action ends."
          footer={confirmFooter("busy")}
        />
      </SpecimenRow>
      <SpecimenRow label="Error">
        <DialogSurface
          size="sm"
          title="Delete the draft?"
          description="This cannot be undone."
          footer={confirmFooter("ready")}
        >
          <TextField
            label="Reason"
            isInvalid
            errorMessage="The draft could not be deleted. Try again."
          />
        </DialogSurface>
      </SpecimenRow>
    </div>
  );
}

function Purpose() {
  const [done, setDone] = useState("Nothing has happened yet.");
  return (
    <>
      <EditTaskDialog onSave={() => setDone("Saved.")} />
      <DeleteProjectDialog onAction={() => setDone("Deleted.")} />
      <span role="status">{done}</span>
    </>
  );
}

export function DialogPage() {
  return (
    <UsagePage
      title="Dialog"
      summary="A modal over a scrim for one short job: a title, a body and its actions. The destructive confirm asks before something cannot be undone."
      links="Linear ENG-006 §5, §6, §7, §8, §14.3, §16 · ADR-013 · PLT-81"
      purposeNote="Use a dialog when the page must wait for an answer or a short form. To look at an object without leaving the list, use the Peek panel; for a few controls beside a button, a popover."
      purpose={<Purpose />}
      anatomy={[
        ["Scrim", "bg.scrim over the whole window. The page behind cannot be used."],
        ["Panel", "bg.overlay, radius.panel, a hairline and elevation 3."],
        ["Title", "The heading, and the dialog's accessible name."],
        ["Description", "Optional sentence under the title, read with the name."],
        [
          "Close",
          "A ghost icon button with a tooltip. The destructive confirm has none.",
        ],
        ["Body", "Scrolls when the window is too short; hairlines show where."],
        ["Actions", "Buttons at the end, the primary or danger one last."],
      ]}
      variantsNote="Three widths, never wider than the window. The destructive confirm is sm."
      variants={<Sizes />}
      statesNote="Buttons keep their own hover, pressed, focus and disabled states. A confirm shows its action as busy until the work ends."
      states={<States />}
      keyboard={[
        ["Tab, Shift + Tab", "Move through the dialog. Focus does not leave it."],
        [
          "Esc",
          "Closes the dialog; in a confirm it means Cancel. An open menu, list, popover or tooltip closes first.",
        ],
        [
          "Enter, Space",
          "Press the focused button. In a confirm, Cancel is focused first.",
        ],
      ]}
      accessibility={[
        "role=dialog, or alertdialog for the destructive confirm, named by its title.",
        "The description is the dialog's description.",
        "The dialog opens with the focus in its first enabled, editable field; a field with autoFocus wins. Radios, segments, checkboxes, switches and sliders are passed over. Focus alone opens no list or calendar. Without a field, and on a touch screen, the focus is on the dialog.",
        "Focus stays in the dialog, and returns to the trigger on close.",
        "The page behind is hidden from assistive technology and does not scroll.",
        "A press on the scrim closes a dialog, never a confirm.",
        "With reduced motion the panel fades and does not move.",
        "Uncontrolled tooltips, menus and popovers left open on the page close when a dialog opens. Controlled overlays must close themselves (ENG-006 §19.4; useIsModalOpen reports when any modal is open).",
      ]}
      doItems={[
        "Name the action on the button: Delete project, not OK.",
        "Say in the description what will be lost.",
        "Keep one primary action.",
      ]}
      dontItems={[
        "Do not stack dialogs more than one deep.",
        "Do not use the confirm for something that can be undone.",
        "Do not put a whole page in a dialog.",
      ]}
      stylesheets={[stylesheetOf("Dialog")]}
    />
  );
}
