// Components / Toast (PLT-82). The usage page, and the examples the stories share.
import {
  Button,
  createToastQueue,
  Dialog,
  space,
  ToastRegion,
  type CalloutTone,
  type ToastOptions,
  type ToastQueue,
} from "@vps/ui";
import { calloutTones, ToastSurface } from "@vps/ui/internal";
import { type CSSProperties, useEffect, useState } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";

const row: CSSProperties = { display: "flex", flexWrap: "wrap", gap: space["8"] };
const stack: CSSProperties = { display: "grid", gap: space["12"] };

export const toastCopy: Record<CalloutTone, ToastOptions> = {
  info: { tone: "info", title: "Export started", description: "We will email the file." },
  success: { tone: "success", title: "Timesheet approved" },
  warning: { tone: "warning", title: "Rate missing", description: "Hours are logged." },
  danger: {
    tone: "danger",
    title: "Could not save",
    description: "Check your connection and try again.",
  },
};

const labels: Record<CalloutTone, string> = {
  info: "Export",
  success: "Approve",
  warning: "Log hours",
  danger: "Save",
};

/** One queue and its region, cleared when the story goes. */
export function useDemoQueue(): ToastQueue {
  const [queue] = useState(() => createToastQueue());
  useEffect(() => () => queue.clear(), [queue]);
  return queue;
}

/** Buttons that raise toasts, with the region they appear in. */
export function ToastDemo({ onUndo }: { onUndo?: () => void }) {
  const queue = useDemoQueue();
  return (
    <>
      <div style={row}>
        {calloutTones.map((tone) => (
          <Button key={tone} onPress={() => queue.add(toastCopy[tone])}>
            {labels[tone]}
          </Button>
        ))}
        <Button
          onPress={() =>
            queue.add({
              tone: "success",
              title: "Task archived",
              action: { label: "Undo", onAction: () => onUndo?.() },
            })
          }
        >
          Archive task
        </Button>
      </div>
      <ToastRegion queue={queue} />
    </>
  );
}

/** A toast raised from inside an open dialog. */
export function ToastOverDialog() {
  const queue = useDemoQueue();
  return (
    <>
      <Dialog
        title="Edit rates"
        trigger={<Button>Edit rates</Button>}
        footer={
          <Button
            variant="primary"
            onPress={() =>
              queue.add({
                tone: "success",
                title: "Rates saved",
                action: { label: "Undo", onAction: () => {} },
              })
            }
          >
            Save rates
          </Button>
        }
      >
        The toast appears above the dialog and can be used while it is open.
      </Dialog>
      <ToastRegion queue={queue} />
    </>
  );
}

function Tones() {
  return (
    <div style={stack}>
      {calloutTones.map((tone) => (
        <ToastSurface key={tone} {...toastCopy[tone]} />
      ))}
    </div>
  );
}

function States() {
  return (
    <div style={stack}>
      <ToastSurface tone="success" title="Title only" />
      <ToastSurface
        tone="success"
        title="Task archived"
        action={{ label: "Undo", onAction: () => {} }}
      />
      <ToastSurface
        tone="danger"
        title="A title long enough to need a second line in the toast's width"
        description="Danger stays until someone closes it."
      />
    </div>
  );
}

export function ToastPage() {
  return (
    <UsagePage
      title="Toast"
      summary="A short message about something that just happened, in the corner of the window. It does not take focus."
      links="Linear ENG-006 §5, §6, §8, §13.3 · ADR-013 · PLT-82"
      purposeNote="Use a toast to confirm what someone did, with Undo where that is possible, or to report that something in the background finished or failed."
      purpose={<ToastDemo />}
      anatomy={[
        ["Card", "The tone's tint, a hairline, elevation 2, size.overlay.toast wide."],
        ["Icon", "One per tone."],
        ["Title", "What happened, in a few words."],
        ["Description", "Optional sentence."],
        ["Action", "Optional small button, such as Undo. The toast closes once it runs."],
        ["Close", "Always there."],
      ]}
      variantsNote="Four tones. createToastQueue makes the queue; ToastRegion, placed once, shows it."
      variants={<Tones />}
      statesNote="At most three show; the rest wait. A toast leaves after six seconds (toast.timeout), counted only while the region is not hovered or focused. A danger toast, and a toast with an action, stay until closed."
      states={<States />}
      keyboard={[
        ["F6", "Move to the notifications."],
        ["Tab, Shift + Tab", "Move through the toasts, their actions and close buttons."],
        ["Enter, Space", "Press the focused button."],
      ]}
      accessibility={[
        "Each toast is announced politely, with its tone in words, title, description and action. Focus stays where it was.",
        "The region is a landmark named by how many notifications it holds; each toast is a non-modal alertdialog named by its title.",
        "Closing a toast with focus in it moves focus to the next one, and from the last one back to where it was.",
        "Toasts sit above dialogs and stay usable while one is open.",
        "With reduced motion a toast fades in and does not move.",
      ]}
      doItems={[
        "Offer Undo instead of asking first, where the action can be undone.",
        "Name the thing: Task archived, not Success.",
      ]}
      dontItems={[
        "Do not put the only way to do something in a toast.",
        "Do not use a toast for an error the person must fix on this page.",
        "Do not raise several toasts for one action.",
      ]}
      stylesheets={[stylesheetOf("callout"), stylesheetOf("Toast")]}
    />
  );
}
