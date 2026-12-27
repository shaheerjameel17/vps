// Components / Activity stream and comment composer (Linear ENG-006 §23.1; PRD-008 §4; PLT-130).
// Fictional people and tasks.
import {
  ActivityStream,
  CommentComposer,
  Link,
  size,
  space,
  TextLink,
  type ActivityItem,
  type ActivityStreamProps,
  type Key,
  type MentionPerson,
} from "@vps/ui";
import { useState, type ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { docsNow } from "./day";

export const mentionPeople: readonly MentionPerson[] = [
  { id: "ayesha", name: "Ayesha Khan", email: "ayesha@studio.example" },
  { id: "bilal", name: "Bilal Tariq", email: "bilal@studio.example" },
  { id: "nadia", name: "Nadia Hussain", email: "nadia@studio.example" },
  { id: "sana", name: "Sana Malik", email: "sana@studio.example" },
];

const names = mentionPeople.map(({ name }) => name);

export const activityItems: readonly ActivityItem[] = [
  {
    id: "a-1",
    kind: "change",
    actor: { name: "Ayesha Khan" },
    verb: "created the task",
    time: new Date(2026, 11, 7, 9, 5),
  },
  {
    id: "a-2",
    kind: "change",
    actor: { name: "Bilal Tariq" },
    verb: "changed the status to",
    object: "In progress",
    time: new Date(2026, 11, 8, 16, 20),
  },
  {
    id: "a-3",
    kind: "comment",
    actor: { name: "Nadia Hussain" },
    body: "The client confirmed the credit note rate.\n@Ayesha Khan can you check the November sample again?",
    mentions: names,
    time: new Date(2026, 11, 9, 10, 15),
  },
  {
    id: "a-4",
    kind: "change",
    actor: { name: "Ayesha Khan" },
    verb: "linked",
    object: <TextLink href="#november-sample">November sample.csv</TextLink>,
    icon: Link,
    time: new Date(2026, 11, 9, 13, 20),
  },
  {
    id: "a-5",
    kind: "comment",
    actor: { name: "Ayesha Khan" },
    body: "Checked, and the totals match. Ready for review.",
    time: new Date(2026, 11, 9, 13, 40),
  },
];

/** A stream and its composer, as a page puts them together. Sending adds a comment. */
export function TaskActivity({
  name,
  initialItems = activityItems,
  onSubmit,
  ...stream
}: {
  name: string;
  initialItems?: readonly ActivityItem[];
  onSubmit?: (text: string, mentionedKeys: Key[]) => void;
} & Omit<ActivityStreamProps, "aria-label" | "items">) {
  const [items, setItems] = useState(initialItems);
  return (
    <div style={{ display: "grid", gap: space["16"], minInlineSize: 0 }}>
      <ActivityStream {...stream} aria-label={name} items={items} />
      <CommentComposer
        people={mentionPeople}
        onSubmit={(body, mentionedKeys) => {
          onSubmit?.(body, mentionedKeys);
          setItems((current) => [
            ...current,
            {
              id: `new-${current.length + 1}`,
              kind: "comment",
              actor: { name: "Ayesha Khan" },
              body,
              mentions: names,
              time: docsNow,
            },
          ]);
        }}
      />
    </div>
  );
}

/** As wide as the reading column of an object page. */
export function ActivityFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{ inlineSize: "100%", maxInlineSize: size.overlay["dialog-lg"] }}>
      {children}
    </div>
  );
}

const noop = () => {};

export function ActivityStreamPage() {
  return (
    <UsagePage
      title="Activity stream"
      summary="The comments and the changes of an object in one list, with the newest last, and the field to write the next comment."
      links="Linear ENG-006 §6, §8, §23.1 · PRD-008 §4 · PLT-130"
      purposeNote="The end of an object page or a peek panel. The markup is the same in both."
      purpose={
        <ActivityFrame>
          <TaskActivity name="Activity on DEL-214" />
        </ActivityFrame>
      }
      anatomy={[
        ["Filter", "All, Comments or Changes. All is chosen at first."],
        [
          "Change",
          "One line: who, what, the object, and when. An icon can replace the avatar.",
        ],
        ["Comment", "A card with who, when and the text. Line breaks are kept."],
        ["Mention", "“@” and the whole name, on a quiet ground."],
        ["Composer", "The text, the shortcut and the button, in one box."],
      ]}
      variantsNote="ActivityStream and CommentComposer are two components. A person who may not comment gets the stream alone."
      variants={
        <ActivityFrame>
          <ActivityStream
            aria-label="Activity, read only"
            items={activityItems.slice(0, 3)}
          />
        </ActivityFrame>
      }
      statesNote="Nothing yet, loading, and the composer with text, while it sends, and disabled."
      states={
        <div style={{ display: "grid", gap: space["24"], inlineSize: "100%" }}>
          <SpecimenRow label="Empty">
            <ActivityFrame>
              <ActivityStream aria-label="Empty activity" items={[]} />
            </ActivityFrame>
          </SpecimenRow>
          <SpecimenRow label="Loading">
            <ActivityFrame>
              <ActivityStream
                aria-label="Loading activity"
                items={[]}
                isPending
                loadingRowCount={3}
              />
            </ActivityFrame>
          </SpecimenRow>
          <SpecimenRow label="With text">
            <ActivityFrame>
              <CommentComposer
                label="Comment with text"
                defaultValue="Thanks @Bilal Tariq, I will check it today."
                people={mentionPeople}
                onSubmit={noop}
              />
            </ActivityFrame>
          </SpecimenRow>
          <SpecimenRow label="Sending">
            <ActivityFrame>
              <CommentComposer
                label="Comment that is being sent"
                isPending
                onSubmit={noop}
              />
            </ActivityFrame>
          </SpecimenRow>
          <SpecimenRow label="Disabled">
            <ActivityFrame>
              <CommentComposer label="Comment, disabled" isDisabled onSubmit={noop} />
            </ActivityFrame>
          </SpecimenRow>
        </div>
      }
      keyboard={[
        ["Tab", "To the filter, the links in the stream, the composer and its button."],
        ["Arrow keys", "In the filter: choose what is shown."],
        ["Mod+Enter", "In the composer: send the comment."],
        ["@", "In the composer: list the people whose name starts with what follows."],
        ["Up, Down", "In the list of people: move."],
        ["Enter, Tab", "In the list of people: write the name."],
        ["Escape", "Close the list of people and leave the text as it is."],
      ]}
      accessibility={[
        "The stream is an ordered list, and each comment is an article named by its author.",
        "A new item is announced politely, once: 'Bilal Tariq commented', or '3 new items'. Items that were there when the stream loaded are not.",
        "Focus stays in the text while the list of people is open, and the number of people is announced.",
        "A time shows as '2 hr ago' and holds the full date in its tooltip and its dateTime.",
        "A mention keeps its “@”, so it does not depend on the ground behind it.",
      ]}
      doItems={[
        "Write a change as a sentence after the name: 'changed the status to In review'.",
        "Save the keys of the mentioned people that onSubmit gives, not only the text.",
        "Give people with the same name an email, so the right one can be picked. Only the picked one is reported.",
        "Put the text back with value when sending fails.",
      ]}
      dontItems={[
        "Do not put rich text, Markdown or files in a comment: it is plain text.",
        "Do not use the stream for an audit log: that is a table with its own filters.",
      ]}
      stylesheets={[stylesheetOf("ActivityStream"), stylesheetOf("CommentComposer")]}
    />
  );
}
