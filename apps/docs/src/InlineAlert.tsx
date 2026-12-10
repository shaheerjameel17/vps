// Components / Inline alert (PLT-82). The usage page, and the examples the stories share.
import { Button, InlineAlert, space, type CalloutTone } from "@vps/ui";
import { calloutTones } from "@vps/ui/internal";
import { type CSSProperties, useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";

const stack: CSSProperties = { display: "grid", gap: space["12"], inlineSize: "100%" };

export const alertCopy: Record<CalloutTone, { title: string; body: string }> = {
  info: {
    title: "Rates are in the client's currency",
    body: "Convert them before you compare two projects.",
  },
  success: {
    title: "Timesheet approved",
    body: "It is ready for the next invoice run.",
  },
  warning: {
    title: "Three days are unfilled",
    body: "Add people, or move the milestone.",
  },
  danger: {
    title: "The project could not be saved",
    body: "Check the end date and try again.",
  },
};

function Tones() {
  return (
    <div style={stack}>
      {calloutTones.map((tone) => (
        <InlineAlert
          key={tone}
          tone={tone}
          title={alertCopy[tone].title}
          description={alertCopy[tone].body}
          action={{ label: "Review", onAction: () => {} }}
          onDismiss={() => {}}
        />
      ))}
    </div>
  );
}

function States() {
  return (
    <div style={stack}>
      <SpecimenRow label="Title only">
        <InlineAlert tone="success" title="Timesheet approved" />
      </SpecimenRow>
      <SpecimenRow label="Body only">
        <InlineAlert description="Rates are shown without tax." />
      </SpecimenRow>
      <SpecimenRow label="With action">
        <InlineAlert
          tone="warning"
          title="Three days are unfilled"
          action={{ label: "Find people", onAction: () => {} }}
        />
      </SpecimenRow>
      <SpecimenRow label="Dismissable">
        <InlineAlert title="A newer version is ready" onDismiss={() => {}} />
      </SpecimenRow>
    </div>
  );
}

/** Alerts raised by the person's own actions, which is when they are announced. */
export function RaisedAlerts({ onRetry }: { onRetry?: () => void }) {
  const [shown, setShown] = useState<"success" | "danger">();
  return (
    <div style={stack}>
      <div style={{ display: "flex", gap: space["8"] }}>
        <Button onPress={() => setShown("success")}>Approve timesheet</Button>
        <Button onPress={() => setShown("danger")}>Save project</Button>
      </div>
      {shown ? (
        <InlineAlert
          key={shown}
          tone={shown}
          title={alertCopy[shown].title}
          description={alertCopy[shown].body}
          raisedBy="action"
          action={
            shown === "danger"
              ? { label: "Try again", onAction: () => onRetry?.() }
              : undefined
          }
          onDismiss={() => setShown(undefined)}
        />
      ) : null}
    </div>
  );
}

export function InlineAlertPage() {
  return (
    <UsagePage
      title="Inline alert"
      summary="A tinted callout in the content, next to what it is about: a title, a body, one action and a dismiss, each optional but one of the first two."
      links="Linear ENG-006 §6, §8, §13.3, §14.2 · PLT-82"
      purposeNote="Use an inline alert for something that stays true and belongs to one part of the page. For the whole page use a banner; for something that just happened and needs no answer, a toast."
      purpose={<RaisedAlerts />}
      anatomy={[
        ["Fill", "The tone's tint, radius.card. Only callouts have a filled tint."],
        ["Icon", "One per tone, so colour is never the only signal."],
        ["Title", "Optional, in a few words."],
        ["Body", "Optional, one or two sentences."],
        ["Action", "Optional small button."],
        ["Dismiss", "Optional ghost icon button with a tooltip."],
      ]}
      variantsNote="Four tones: info, success, warning and danger."
      variants={<Tones />}
      statesNote="The callout itself has no hover or focus; its buttons keep theirs."
      states={<States />}
      keyboard={[
        ["Tab, Shift + Tab", "Move to the action and the dismiss button."],
        ["Enter, Space", "Press the focused button."],
      ]}
      accessibility={[
        "Each tone has an icon, and a hidden word before the text: Information, Success, Warning or Error.",
        "raisedBy=page, the default: it was there with the page, and has no role.",
        "raisedBy=system: it appeared by itself, and is role=status.",
        "raisedBy=action: a warning or danger that answers what the person did is role=alert; info and success are role=status.",
        "A status that appears later is not heard by every screen reader. For an event, use a toast.",
        "Dismissing removes the button with focus: move focus somewhere sensible, such as the control the alert was about.",
      ]}
      doItems={[
        "Put it next to what it is about.",
        "Say what to do, and offer it as the action.",
        "Set raisedBy when it answers an action.",
      ]}
      dontItems={[
        "Do not use it for a field's own error: the field has one.",
        "Do not stack several; say it once.",
        "Do not use raisedBy=action to make an alert louder.",
      ]}
      stylesheets={[stylesheetOf("callout"), stylesheetOf("InlineAlert")]}
    />
  );
}
