// Components / Error state (PLT-83). The usage page, and an error raised by an action.
import { Button, color, ErrorState } from "@vps/ui";
import { useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { ErrorPanel, ErrorPeople, Frame, RetryingList, stack } from "./states-examples";

/** An error that answers what the person just did, which is when it is an alert. */
export function RaisedError() {
  const [failed, setFailed] = useState(false);
  return (
    <div style={stack}>
      <div>
        <Button onPress={() => setFailed(true)}>Open report</Button>
      </div>
      {failed ? (
        <ErrorState
          size="inline"
          raisedBy="action"
          title="The report did not open"
          description="Try again in a moment."
          onRetry={() => {}}
        />
      ) : null}
    </div>
  );
}

export function ErrorStatePage() {
  return (
    <UsagePage
      title="Error state"
      summary="An icon, a title, a description and Retry, where content could not be fetched, with the technical text folded away."
      links="Linear ENG-006 §6, §7, §8 · PLT-83"
      purposeNote="Use it in place of content that could not be fetched. Say what failed and what to do. If you still have the last data, keep it, and use an Inline alert above it instead."
      purpose={
        <Frame>
          <RetryingList />
        </Frame>
      }
      anatomy={[
        ["Icon", "In the danger colour, with the hidden word Error before the title."],
        ["Title", "What could not be shown."],
        ["Description", "What to do about it."],
        ["Retry", "Shows a spinner while it runs."],
        ["Details", "Optional technical text in the mono face, closed at first."],
      ]}
      variantsNote="Two sizes: page and inline."
      variants={
        <div style={stack}>
          <SpecimenRow label="Page">
            <Frame>
              <ErrorState
                headingLevel={3}
                title="The project did not load"
                description="Check your connection and try again."
                onRetry={() => {}}
              />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Inline, in a table">
            <Frame>
              <ErrorPeople />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Inline, in a panel">
            <ErrorPanel />
          </SpecimenRow>
        </div>
      }
      statesNote="Failed, retrying, and failed again. While it retries, the button keeps focus and ignores presses."
      states={
        <div style={stack}>
          <SpecimenRow label="Retrying">
            <Frame>
              <ErrorState
                size="inline"
                isPending
                title="Tasks did not load"
                description="Check your connection and try again."
                onRetry={() => {}}
              />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Raised by an action">
            <RaisedError />
          </SpecimenRow>
        </div>
      }
      keyboard={[
        ["Tab, Shift + Tab", "Move to Retry and to the details button."],
        ["Enter, Space", "Retry, or open and close the details."],
      ]}
      accessibility={[
        "A page title is a heading, level 2 unless headingLevel says otherwise. An inline title is text unless a level is given.",
        "Use headingLevel={1} when the state is all the page shows and nothing else on it is the page's heading. The title looks the same at every level.",
        "It is role=alert only when it answers the person: raisedBy=action, or their own retry failing again. Otherwise it has no live role.",
        "Keep it mounted while the retry runs, with isPending. If the retry fails, focus stays on Retry and the message is said again.",
        "Pass focusAfterRetryRef: when the retry works and the error goes away, focus moves to the content.",
        "The details are text only. Never put anything private in them.",
      ]}
      doItems={[
        "Put it where the content would have been.",
        "Clear the error and isPending in the same update when a retry works.",
      ]}
      dontItems={[
        "Do not hide data you already have behind it.",
        "Do not put a stack trace or an address in the description.",
        <>
          Do not use it for no permission: use{" "}
          <a
            href="/?path=/story/components-no-permission-state--usage"
            style={{ color: color.text.link }}
          >
            No permission state
          </a>{" "}
          instead.
        </>,
      ]}
      stylesheets={[stylesheetOf("StateBlock"), stylesheetOf("ErrorState")]}
    />
  );
}
