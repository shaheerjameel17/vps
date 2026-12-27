// Inbox list and Inbox item (Linear ENG-006 §6, §8, §13.4, §14, §16 items 1 and 10; PRD-008 §5;
// ADR-013; PLT-37, PLT-70). The list is the PLT-69 List and the item is a ListRow with its own
// content, so it is one row of a GridList: role="grid" and "row", roving focus, arrow keys,
// Home and End. Selection is off (`selectionMode="none"`): a press or Enter always opens the
// item, which PLT-72 explains.
//
// Anatomy, left to right: a dot column (the unread marker, kept for read items too so the
// text does not move), the actor's avatar or an icon, and one body column that holds the
// title, the meta line and the description. Those three share the body's left edge and
// nothing else indents them (PLT-37). The actions are not in the column: they float over the
// row's inline-end, on the title line, and add no height (PLT-70).
import type { RegistryIcon } from "../icons/Icon";
import { createContext, useContext, type KeyboardEvent, type ReactNode } from "react";
import { Check, CheckCheck, CircleDot, Clock, Icon } from "../icons";
import type { Instant, Key, Person } from "../types";
import { Avatar } from "./Avatar";
import { Button, IconButton } from "./Button";
import { List, ListRow } from "./List";
import {
  formatFullTime,
  formatRelativeTime,
  readInstant,
  type RelativeTimeOptions,
} from "./relativeTime";
import { useNow, useVultoLocale } from "./VultoProvider";

/**
 * The inbox keys of PRD-008 §5. Backspace marks an item done and H snoozes it; U is
 * unsubscribe, which is not an action of this component. Marking read or unread has no key.
 */
export const inboxKeys = { done: "Backspace", snooze: "H" } as const;

interface InboxActions {
  onDone?: (key: Key) => void;
  onSnooze?: (key: Key) => void;
  onToggleRead?: (key: Key) => void;
}

const ActionsContext = createContext<InboxActions>({});

export interface InboxListProps extends InboxActions {
  /** Names the list for assistive technology: "Inbox". Required. */
  "aria-label": string;
  /** Opens an item: runs on a press and on Enter, whether or not it is unread. */
  onAction?: (key: Key) => void;
  /** Hears the key of the item that holds focus, or `null` when focus leaves the list. */
  onFocusedKeyChange?: (key: Key | null) => void;
  /** What to show when there are no items. */
  renderEmptyState?: () => ReactNode;
  /** `InboxItem`s. */
  children: ReactNode;
}

/** The row an event came from, when the row itself (not a button inside it) has focus. */
function focusedRowKey(event: KeyboardEvent): string | undefined {
  const target = event.target;
  if (!(target instanceof HTMLElement) || target.getAttribute("role") !== "row") {
    return undefined;
  }
  return target.dataset["key"];
}

/**
 * The list of items. Arrow keys, J and K, Home and End and Enter are the List's. On top
 * of them, with a row focused: Backspace runs `onDone` and H runs `onSnooze` (PRD-008 §5).
 * A key with a modifier is left alone, and a key does nothing when its handler is not set.
 */
export function InboxList({
  children,
  onAction,
  onDone,
  onSnooze,
  onToggleRead,
  ...props
}: InboxListProps) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const key = focusedRowKey(event);
    if (key === undefined) return;
    if (event.key === inboxKeys.done && onDone) {
      event.preventDefault();
      onDone(key);
    } else if (event.key.toLowerCase() === inboxKeys.snooze.toLowerCase() && onSnooze) {
      event.preventDefault();
      onSnooze(key);
    }
  };
  return (
    <ActionsContext value={{ onDone, onSnooze, onToggleRead }}>
      {/* The wrapper only listens: key events bubble up to it from the rows. It adds no box. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- event delegation wrapper catching bubbling row keydown events */}
      <div className="vps-inbox-list" onKeyDown={onKeyDown}>
        <List {...props} selectionMode="none" onAction={onAction}>
          {children}
        </List>
      </div>
    </ActionsContext>
  );
}

export interface InboxDecisionAction {
  /** What the button does: "Draft change order". */
  label: string;
  onAction: () => void;
  isDisabled?: boolean;
}

export interface InboxDecision {
  /** A short line before the actions: "The estimate went over by 6 h". */
  text?: string;
  /** Two or three choices, as buttons in the item. */
  actions: readonly InboxDecisionAction[];
}

export interface InboxItemProps {
  /** The item's key: what `onAction` and the list's handlers receive. */
  id: Key;
  /** What the item is about: "NWH-131 Reconcile Q3 timesheets". One line, cut with an ellipsis. */
  title: string;
  /** Who did it: "Ada Lovelace". The name is in the meta line, and the avatar is theirs. */
  actor: Person;
  /** What they did: "commented", "assigned you". */
  action: string;
  /** When it happened. The meta line shows how long ago, relative to now. */
  time: Instant;
  /** An optional line of detail, one line, cut with an ellipsis: the comment's first words. */
  description?: string;
  /**
   * A question the person can answer without opening the item. Its buttons are always shown,
   * and Arrow Right from the item reaches them. Pressing one does not open the item.
   */
  decision?: InboxDecision;
  isUnread?: boolean;
  /** The item's object is open next to the list. Neutral fill, aria-current. */
  isCurrent?: boolean;
  /** An icon instead of the actor's avatar, for an event with no person: a reminder. */
  icon?: RegistryIcon;
}

/** The row's accessible name: what the dot, the glyphs and the time say, in words. */
export function inboxItemName({
  title,
  actor,
  action,
  time,
  now,
  locale,
  description,
  decision,
  isUnread,
}: Pick<
  InboxItemProps,
  "title" | "actor" | "action" | "time" | "description" | "decision" | "isUnread"
> &
  Pick<RelativeTimeOptions, "now" | "locale">): string {
  const when = formatRelativeTime(time, { now, locale, style: "long" });
  return [
    isUnread ? "Unread" : undefined,
    title,
    `${actor.name} ${action}`,
    when,
    description,
    decision?.text,
  ]
    .filter(Boolean)
    .join(", ");
}

function Action({
  icon,
  label,
  shortcut,
  onPress,
}: {
  icon: RegistryIcon;
  label: string;
  shortcut?: string;
  onPress: () => void;
}) {
  return (
    <IconButton
      icon={icon}
      label={label}
      shortcut={shortcut}
      variant="ghost"
      size="sm"
      onPress={onPress}
    />
  );
}

/** Notification row inside an `InboxList` with unread state and inline actions. */
export function InboxItem({
  id,
  title,
  actor,
  action,
  time,
  description,
  decision,
  isUnread = false,
  isCurrent,
  icon,
}: InboxItemProps) {
  const { onDone, onSnooze, onToggleRead } = useContext(ActionsContext);
  const hasActions = Boolean(onDone ?? onSnooze ?? onToggleRead);
  const actionCount = ["none", "one", "two", "three"][
    [onDone, onSnooze, onToggleRead].filter(Boolean).length
  ];
  const now = useNow();
  const locale = useVultoLocale();
  const options: RelativeTimeOptions = { now, locale };
  const moment = readInstant(time);
  const ago = formatRelativeTime(time, { ...options, style: "narrow" });
  return (
    <ListRow
      id={id}
      title={title}
      textValue={inboxItemName({
        title,
        actor,
        action,
        time,
        now,
        locale,
        description,
        decision,
        isUnread,
      })}
      isCurrent={isCurrent}
    >
      <span
        className="vps-inbox-item"
        data-unread={isUnread ? "" : undefined}
        data-actions={actionCount}
      >
        {/* The dot is a shape and the title is heavier, so unread is not colour alone; the
            row's name says "Unread" too. The column is there for read items as well. */}
        <span className="vps-inbox-item__dot" aria-hidden="true" />
        <span className="vps-inbox-item__lead">
          {icon ? (
            <Icon icon={icon} size="md" color="default" />
          ) : (
            <Avatar name={actor.name} src={actor.avatarSrc} decorative />
          )}
        </span>
        <span className="vps-inbox-item__body">
          <span className="vps-inbox-item__title" title={title}>
            {title}
          </span>
          <span className="vps-inbox-item__meta">
            <span className="vps-inbox-item__actor">{actor.name}</span>
            <span className="vps-inbox-item__separator" aria-hidden="true">
              ·
            </span>
            <span className="vps-inbox-item__action">{action}</span>
            <span className="vps-inbox-item__separator" aria-hidden="true">
              ·
            </span>
            {moment ? (
              <time
                className="vps-inbox-item__time"
                dateTime={moment.toISOString()}
                title={formatFullTime(moment, locale)}
              >
                {ago}
              </time>
            ) : (
              <span className="vps-inbox-item__time">{ago}</span>
            )}
          </span>
          {description ? (
            <span className="vps-inbox-item__description" title={description}>
              {description}
            </span>
          ) : null}
          {decision ? (
            <span className="vps-inbox-item__decision">
              {decision.text ? (
                <span className="vps-inbox-item__decision-text">{decision.text}</span>
              ) : null}
              <span
                className="vps-inbox-item__decision-actions"
                role="group"
                aria-label={title}
              >
                {decision.actions.map(({ label, onAction, isDisabled }) => (
                  <Button
                    key={label}
                    size="sm"
                    onPress={onAction}
                    isDisabled={isDisabled}
                  >
                    {label}
                  </Button>
                ))}
              </span>
            </span>
          ) : null}
        </span>
        {hasActions ? (
          <span className="vps-inbox-item__actions" role="group" aria-label="Actions">
            {onDone ? (
              <Action
                icon={Check}
                label="Mark as done"
                shortcut={inboxKeys.done}
                onPress={() => onDone(id)}
              />
            ) : null}
            {onSnooze ? (
              <Action
                icon={Clock}
                label="Snooze"
                shortcut={inboxKeys.snooze}
                onPress={() => onSnooze(id)}
              />
            ) : null}
            {onToggleRead ? (
              <Action
                icon={isUnread ? CheckCheck : CircleDot}
                label={isUnread ? "Mark as read" : "Mark as unread"}
                onPress={() => onToggleRead(id)}
              />
            ) : null}
          </span>
        ) : null}
      </span>
    </ListRow>
  );
}
