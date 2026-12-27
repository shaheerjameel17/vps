// Components / Inbox item (PLT-70; finding PLT-37). The usage page, the state matrix and the
// realistic "VPS inbox" the stories share.
import {
  AlarmClock,
  EmptyState,
  Inbox,
  InboxItem,
  InboxList,
  radius,
  size,
  color,
  type InboxItemProps,
  type Key,
} from "@vps/ui";
import { type PropsWithChildren, useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage } from "./component-page";
import { hairline } from "./foundation-page";
import { docsNow } from "./day";

/** The docs' "now": the same moment as `docsToday`, in the afternoon, in the viewer's zone. */

/** A moment before `docsNow`, by days, hours and minutes. */
const before = (days: number, hours: number, minutes: number) =>
  new Date(docsNow.getTime() - ((days * 24 + hours) * 60 + minutes) * 60_000);

export interface InboxEntry extends Omit<InboxItemProps, "now" | "isCurrent"> {
  id: string;
}

/** Fictional notifications for a fictional professional-services firm. */
export const inboxEntries: readonly InboxEntry[] = [
  {
    id: "n1",
    title: "NWH-131 Reconcile Q3 timesheets against the Northwind statement of work",
    actor: { name: "Ada Lovelace" },
    action: "commented",
    time: before(0, 0, 2),
    description:
      "The totals match except for the Lisbon workshop week; can you confirm the hours with the client?",
    isUnread: true,
  },
  {
    id: "n2",
    title: "HBR-042 Draft the change order for the Harbour audit scope extension",
    actor: { name: "Grace Hopper" },
    action: "assigned you",
    time: before(0, 0, 40),
    isUnread: true,
  },
  {
    id: "n3",
    title: "PLN-217 Review the staffing plan for the January kick-off",
    actor: { name: "Priya Raman" },
    action: "mentioned you",
    time: before(0, 3, 10),
    description:
      "Tomás is on leave the first week, so the second analyst starts on the 12th.",
  },
  {
    id: "n4",
    title: "FIN-088 Update the rate card assumptions for fixed-fee projects",
    actor: { name: "Alan Turing" },
    action: "moved it to In review",
    time: before(1, 0, 0),
  },
  {
    id: "n5",
    title: "OPS-301 Collect expense receipts from the Lisbon workshop",
    actor: { name: "Reminder" },
    action: "is due soon",
    time: before(4, 0, 0),
    icon: AlarmClock,
  },
  {
    id: "n6",
    title: "NWH-140 Confirm a client review slot for the data migration deliverable",
    actor: { name: "Marie Curie" },
    action: "approved your request",
    time: before(10, 0, 0),
  },
];

/** A frame as wide as a main sheet. */
export function InboxFrame({
  children,
  width = size.overlay["dialog-lg"],
}: PropsWithChildren<{ width?: string }>) {
  return (
    <div
      style={{
        inlineSize: width,
        maxInlineSize: "100%",
        overflow: "hidden",
        border: hairline,
        borderRadius: radius.card,
        background: color.bg.surface,
      }}
    >
      {children}
    </div>
  );
}

export function InboxEntryItem({
  entry,
  isCurrent,
  isUnread,
}: {
  entry: InboxEntry;
  isCurrent?: boolean;
  isUnread?: boolean;
}) {
  const { id, ...rest } = entry;
  return (
    <InboxItem
      key={id}
      id={id}
      {...rest}
      isUnread={isUnread ?? entry.isUnread}
      isCurrent={isCurrent}
    />
  );
}

export interface VpsInboxProps {
  onAction?: (key: Key) => void;
  onDone?: (key: Key) => void;
  onSnooze?: (key: Key) => void;
  /** The key of the item that starts as the current one. */
  defaultCurrent?: Key;
  "aria-label"?: string;
}

/**
 * Six items: two unread, one current, and a mix of people, a reminder and times from just
 * now to ten days ago. Opening an item makes it current and reads it; done and snooze take
 * it out of the list; mark as read or unread flips its dot.
 */
export function VpsInbox({
  onAction,
  onDone,
  onSnooze,
  defaultCurrent = "n3",
  "aria-label": label = "Inbox",
}: VpsInboxProps) {
  const [items, setItems] = useState(inboxEntries);
  const [current, setCurrent] = useState<Key>(defaultCurrent);
  const remove = (key: Key) => setItems((all) => all.filter((entry) => entry.id !== key));
  const setRead = (key: Key, isUnread: boolean) =>
    setItems((all) =>
      all.map((entry) => (entry.id === key ? { ...entry, isUnread } : entry)),
    );
  return (
    <InboxList
      aria-label={label}
      onAction={(key) => {
        setCurrent(key);
        setRead(key, false);
        onAction?.(key);
      }}
      onDone={(key) => {
        remove(key);
        onDone?.(key);
      }}
      onSnooze={(key) => {
        remove(key);
        onSnooze?.(key);
      }}
      onToggleRead={(key) =>
        setItems((all) =>
          all.map((entry) =>
            entry.id === key ? { ...entry, isUnread: !entry.isUnread } : entry,
          ),
        )
      }
    >
      {items.map((entry) => (
        <InboxEntryItem key={entry.id} entry={entry} isCurrent={current === entry.id} />
      ))}
    </InboxList>
  );
}

/** An item that asks something, with its three answers, above an ordinary one. */
export function InboxWithDecision({
  onAction,
  onDecide,
  onFocusedKeyChange,
}: {
  onAction?: (key: Key) => void;
  onDecide?: (choice: string) => void;
  onFocusedKeyChange?: (key: Key | null) => void;
}) {
  return (
    <InboxList
      aria-label="Inbox with a decision"
      onAction={onAction}
      onDone={noop}
      onFocusedKeyChange={onFocusedKeyChange}
    >
      <InboxItem
        id="scope"
        title="NWH-140 Extra export format"
        actor={{ name: "Grace Hopper" }}
        action="asked for a decision"
        time={docsNow}
        isUnread
        decision={{
          text: "This work is not in the agreed scope. It is about 6 h.",
          actions: [
            { label: "Draft change order", onAction: () => onDecide?.("change-order") },
            { label: "Mark as goodwill", onAction: () => onDecide?.("goodwill") },
            { label: "Hold", onAction: () => onDecide?.("hold") },
          ],
        }}
      />
      <InboxEntryItem entry={inboxEntries[2] as InboxEntry} />
    </InboxList>
  );
}

const itemVariants = [
  "read",
  "unread",
  "current",
  "unread and current",
  "with description",
  "icon",
  "long title",
] as const;

function matrixCell(variant: string, state: string) {
  const first = inboxEntries[0] as InboxEntry;
  const entry: InboxEntry =
    variant === "icon"
      ? (inboxEntries[4] as InboxEntry)
      : variant === "with description"
        ? { ...first, isUnread: false }
        : variant === "long title"
          ? { ...first, description: undefined, isUnread: false }
          : { ...first, description: undefined };
  const isUnread = variant.startsWith("unread");
  return (
    <InboxFrame width={size.overlay["dialog-md"]}>
      <InboxList
        aria-label={`States: ${variant}, ${state}`}
        onDone={noop}
        onSnooze={noop}
        onToggleRead={noop}
      >
        <InboxEntryItem
          entry={entry}
          isUnread={
            variant === "read" || variant === "current"
              ? false
              : isUnread || entry.isUnread
          }
          isCurrent={variant === "current" || variant === "unread and current"}
        />
      </InboxList>
    </InboxFrame>
  );
}

const noop = () => undefined;

const itemStates = ["default", "hover", "pressed", "focus-visible"] as const;

export function InboxItemStateMatrix() {
  return (
    <StateMatrix
      label="Inbox item states"
      rows={itemVariants}
      rowHeading="Item"
      states={itemStates}
      target='[role="row"]'
      render={matrixCell}
    />
  );
}

export function InboxItemPage() {
  return (
    <UsagePage
      title="Inbox item"
      summary="One notification in the Inbox: who did what, to which object, and how long ago. The title, the meta line and the description start at one left edge, and the actions float at the end of the row without adding height. Unread is a dot and a heavier title, never colour alone."
      links="Linear ENG-006 §6, §8, §13.4, §14.4a, §16 items 1 and 10 · PRD-008 §5 · PLT-37 · PLT-72 · ADR-013 · PLT-70"
      purposeNote="Use an inbox item for the notifications a person triages: mentions, assignments, status changes and reminders. Open the VPS inbox story for the full composition, in either theme and either density."
      purpose={
        <InboxFrame>
          <VpsInbox />
        </InboxFrame>
      }
      anatomy={[
        [
          "Inbox list",
          "The List of PLT-69 with selection off: a grid with an accessible name, rows with roving focus, arrow keys, Home and End. A press or Enter always opens the item (PLT-72).",
        ],
        [
          "Dot column",
          "8 px wide, always there. A dot when the item is unread, empty when it is read, so the text never moves when an item is read.",
        ],
        [
          "Lead",
          "The actor's avatar, or an icon for an event with no person, such as a reminder.",
        ],
        [
          "Title",
          "One line, cut with an ellipsis; the whole text is in the title attribute and the row's name. Body weight when read and body-strong when unread.",
        ],
        [
          "Meta line",
          "Actor, action and how long ago, with a middle dot between them. The time is relative to the `now` prop and is a time element; its title holds the full date.",
        ],
        [
          "Description",
          "Optional, one line, cut with an ellipsis: the first words of a comment.",
        ],
        [
          "Decision",
          "Optional. A short line and two or three labelled buttons under the description, always shown. It is the one part that makes an item taller.",
        ],
        [
          "Actions",
          "Done, snooze and mark as read or unread: ghost icon buttons with tooltips. Done shows Backspace and snooze shows H. They float over the row's inline-end on the title line, on the row's own fill, and take no height. They appear on hover and on focus inside the row, and the title and meta line keep room for them with end padding.",
        ],
        [
          "Shared left edge",
          "The title, the meta line and the description are children of one body column and none has a start margin or padding, so they all start at the body's left edge (PLT-37). The actions are outside that column, so they do not push it.",
        ],
        [
          "Current item",
          "The item open next to the list: bg.pressed with no visible outline (§22.1), and aria-current=true. No accent and no bar (PLT-28).",
        ],
      ]}
      variantsNote="A read item, an unread item, the current item, an unread and current item, an item with a description, an item with an icon and an item with a long title."
      variants={
        <>
          <SpecimenRow label="with a decision">
            <InboxFrame>
              <InboxWithDecision />
            </InboxFrame>
          </SpecimenRow>
          <SpecimenRow label="empty">
            <InboxFrame>
              <InboxList
                aria-label="Empty inbox"
                renderEmptyState={() => (
                  <EmptyState
                    icon={Inbox}
                    title="Nothing needs you"
                    description="New items show up here."
                    size="inline"
                  />
                )}
              >
                {[]}
              </InboxList>
            </InboxFrame>
          </SpecimenRow>
          <SpecimenRow label="items">
            <InboxFrame>
              <InboxList aria-label="Item variants" onDone={noop} onSnooze={noop}>
                <InboxEntryItem entry={inboxEntries[0] as InboxEntry} />
                <InboxEntryItem entry={inboxEntries[1] as InboxEntry} />
                <InboxEntryItem entry={inboxEntries[2] as InboxEntry} isCurrent />
                <InboxEntryItem entry={inboxEntries[4] as InboxEntry} />
              </InboxList>
            </InboxFrame>
          </SpecimenRow>
        </>
      }
      statesNote="Default, hover, pressed and focus-visible for a read, unread, current, unread-and-current, described, icon and long-title item. The actions are shown on hover and focus, over the row's end. Hover, pressed and focus-visible are held here for the picture. Focus is a ring drawn inside the row."
      states={<InboxItemStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves focus into the list, to the item that had it last, and out of it.",
        ],
        ["Arrow Down or J, and Arrow Up or K", "Move to the next and the previous item."],
        ["Home and End", "Move to the first and the last item."],
        ["Enter", "Opens the item. It opens the item whether or not it is unread."],
        ["Backspace", "Marks the focused item done (PRD-008 §5)."],
        ["H", "Snoozes the focused item (PRD-008 §5)."],
        [
          "Any other letter",
          "Is left for the app: a shortcut such as A or S can act on the focused item, which does not move.",
        ],
        [
          "Arrow Right",
          "From the item, moves into its answers and actions; Arrow Right goes on to the next and Tab then walks them. Enter or Space presses the focused action.",
        ],
      ]}
      accessibility={[
        "The list is a grid with an accessible name; each item is a row named by one string: Unread when it is unread, then the title, the actor and the action, how long ago in words, and the description.",
        "Unread is a dot, a heavier title and the word Unread in the name, so it is not colour alone.",
        "The current item is aria-current=true, not selected: it is the item that is open, which is not the same as chosen.",
        "The actions are real buttons with names and tooltips. They are hidden by opacity, so they stay reachable by keyboard and screen reader, and focus inside the row shows them. While hidden they take no pointer, so a click at the row's end opens the item.",
        "Text holds 4.5:1 and the dot, icons and focus rings 3:1 on every fill an item takes, in both themes.",
        "The current item has no visible outline: the accepted exception of §22.1. The outline returns with prefers-contrast: more and in forced colours.",
        "Touch screens get a 44 px minimum row, and the actions are always shown.",
      ]}
      doItems={[
        "Put what the item is about in the title and what happened in the meta line.",
        "Keep every item the same shape: the dot column stays for read items.",
        "Let the actions float at the end of the title line; the row is as tall as its text.",
        "Wire Backspace and H on the list, and reselect the next item yourself after done.",
        "Pass `now` in tests and docs so times do not change.",
      ]}
      dontItems={[
        "Use colour alone for unread; the dot and the weight are the signal.",
        "Give the actions a row of their own or reserve height for them: that makes every row taller.",
        "Let text run under the buttons: the title and meta line keep end padding for them.",
        "Put a long comment in the description; it is one line.",
        "Add a checkbox or selection: opening is the item's job (PLT-72).",
        "Use the accent for the current item; it is neutral.",
      ]}
      stylesheets={[stylesheetOf("InboxItem")]}
    />
  );
}
