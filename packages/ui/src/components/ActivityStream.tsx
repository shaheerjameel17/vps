// Activity stream (Linear ENG-006 §6, §8, §23.1; PRD-008 §4; PLT-130): the comments and the
// changes of an object in one list, the newest last. Text is plain, with mentions.
import { useId, useMemo, useState, type ReactNode } from "react";
import { Activity, Icon } from "../icons";
import type { RegistryIcon } from "../icons/Icon";
import type { Instant, Key, Person } from "../types";
import { Announcement } from "./Announcement";
import { Avatar } from "./Avatar";
import { EmptyState } from "./EmptyState";
import { mentionParts } from "./internal/mentions";
import { useControlledState } from "./internal/useControlledState";
import { LoadingState } from "./LoadingState";
import { formatFullTime, formatRelativeTime, readInstant } from "./relativeTime";
import { SegmentedControl } from "./SegmentedControl";
import { useNow, useVultoLocale } from "./VultoProvider";

interface ActivityBase {
  id: Key;
  actor: Person;
  time: Instant;
}

export interface ActivityComment extends ActivityBase {
  kind: "comment";
  /** Plain text. Line breaks are kept. */
  body: string;
  /** The names that are mentions where the text has "@" and the name. */
  mentions?: readonly string[];
}

export interface ActivityChange extends ActivityBase {
  kind: "change";
  /** What the actor did, after the name: "changed the status to". */
  verb: string;
  /** What it was done to, in stronger text: "In review", or a `TextLink`. */
  object?: ReactNode;
  /** An icon for the kind of change, in place of the actor's avatar. */
  icon?: RegistryIcon;
}

export type ActivityItem = ActivityComment | ActivityChange;

export type ActivityFilter = "all" | "comments" | "changes";

/** The words of the stream, to translate or change them. */
export interface ActivityStreamLabels {
  filter: string;
  all: string;
  comments: string;
  changes: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyComments: string;
  emptyChanges: string;
  /** Says a new comment: "Bilal Ahmed commented". */
  commented: (name: string) => string;
  /** Says several new items at once: "3 new items". */
  newItems: (count: number) => string;
}

export const defaultActivityStreamLabels: ActivityStreamLabels = {
  filter: "Show activity",
  all: "All",
  comments: "Comments",
  changes: "Changes",
  emptyTitle: "No activity yet",
  emptyDescription: "Comments and changes appear here.",
  emptyComments: "No comments yet",
  emptyChanges: "No changes yet",
  commented: (name) => `${name} commented`,
  newItems: (count) => `${count} new items`,
};

export interface ActivityStreamProps {
  /** Names the list for assistive technology: "Activity on DEL-146". Required. */
  "aria-label": string;
  /** The comments and the changes. They are shown by time, the newest last. */
  items: readonly ActivityItem[];
  /** Controlled: what is shown. */
  filter?: ActivityFilter;
  defaultFilter?: ActivityFilter;
  onFilterChange?: (filter: ActivityFilter) => void;
  /** Shows skeleton rows while the first items load. */
  isPending?: boolean;
  /** What is loading, as it reads after "Loading": "activity". */
  loadingLabel?: string;
  loadingRowCount?: number;
  /** What to show when there is nothing under the filter. */
  renderEmptyState?: (filter: ActivityFilter) => ReactNode;
  labels?: Partial<ActivityStreamLabels>;
}

const kindOf: Record<ActivityFilter, ActivityItem["kind"] | null> = {
  all: null,
  comments: "comment",
  changes: "change",
};

/** By time, the newest last. An item with a time that cannot be read keeps the last place. */
function byTime(items: readonly ActivityItem[]): ActivityItem[] {
  return items
    .map((item) => ({ item, at: readInstant(item.time)?.getTime() ?? Infinity }))
    .sort((one, other) => (one.at === other.at ? 0 : one.at - other.at))
    .map(({ item }) => item);
}

/** What to say about the items after the last one that was there before. */
function useNewItemsText(
  items: readonly ActivityItem[],
  isPending: boolean,
  copy: ActivityStreamLabels,
) {
  const last = items.at(-1)?.id ?? null;
  const [seen, setSeen] = useState({ last, isPending, text: "" });
  if (seen.last !== last || seen.isPending !== isPending) {
    const added = items.slice(items.findIndex(({ id }) => id === seen.last) + 1);
    const [first] = added;
    const text =
      seen.isPending ||
      isPending ||
      !first ||
      (added.length === items.length && seen.last !== null)
        ? ""
        : added.length > 1
          ? copy.newItems(added.length)
          : first.kind === "comment"
            ? copy.commented(first.actor.name)
            : `${first.actor.name} ${first.verb}`;
    setSeen({ last, isPending, text });
  }
  return seen;
}

/** The comments and changes of an object, the newest last, with a filter. */
export function ActivityStream({
  "aria-label": ariaLabel,
  items,
  filter,
  defaultFilter = "all",
  onFilterChange,
  isPending = false,
  loadingLabel = "activity",
  loadingRowCount,
  renderEmptyState,
  labels,
}: ActivityStreamProps) {
  const copy = { ...defaultActivityStreamLabels, ...labels };
  const [shown, setShown] = useControlledState<ActivityFilter>(
    filter,
    defaultFilter,
    onFilterChange,
  );
  const ordered = useMemo(() => byTime(items), [items]);
  const news = useNewItemsText(ordered, isPending, copy);
  const kind = kindOf[shown];
  const visible = kind ? ordered.filter((item) => item.kind === kind) : ordered;

  return (
    <div className="vps-activity">
      <div className="vps-activity__filter">
        <SegmentedControl
          aria-label={copy.filter}
          items={[
            { id: "all", label: copy.all },
            { id: "comments", label: copy.comments },
            { id: "changes", label: copy.changes },
          ]}
          selectedKey={shown}
          onSelectionChange={(key) => setShown(key as ActivityFilter)}
        />
      </div>
      {isPending ? (
        <LoadingState label={loadingLabel} rows={loadingRowCount} />
      ) : visible.length > 0 ? (
        <ol className="vps-activity__list" aria-label={ariaLabel}>
          {visible.map((item) => (
            <ActivityRow key={item.id} item={item} />
          ))}
        </ol>
      ) : renderEmptyState ? (
        renderEmptyState(shown)
      ) : (
        <EmptyState
          icon={Activity}
          size="inline"
          title={
            shown === "all"
              ? copy.emptyTitle
              : shown === "comments"
                ? copy.emptyComments
                : copy.emptyChanges
          }
          description={copy.emptyDescription}
        />
      )}
      {news.text ? <Announcement key={news.last} text={news.text} /> : null}
    </div>
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const nameId = useId();
  const { actor } = item;
  const mark = <Avatar name={actor.name} src={actor.avatarSrc} size="xs" decorative />;
  if (item.kind === "change") {
    return (
      <li className="vps-activity__item" data-kind="change">
        <span className="vps-activity__mark" aria-hidden="true">
          {item.icon ? <Icon icon={item.icon} size="sm" color="inherit" /> : mark}
        </span>
        <p className="vps-activity__change">
          <span className="vps-activity__actor">{actor.name}</span> {item.verb}
          {item.object ? (
            <>
              {" "}
              <span className="vps-activity__object">{item.object}</span>
            </>
          ) : null}
          <span aria-hidden="true"> · </span>
          <ActivityTime time={item.time} />
        </p>
      </li>
    );
  }
  return (
    <li className="vps-activity__item" data-kind="comment">
      <article className="vps-activity__comment" aria-labelledby={nameId}>
        <header className="vps-activity__comment-header">
          {mark}
          <span id={nameId} className="vps-activity__actor">
            {actor.name}
          </span>
          <ActivityTime time={item.time} />
        </header>
        <p className="vps-activity__body">
          {mentionParts(item.body, item.mentions ?? []).map((part, index) =>
            part.name ? (
              <span key={index} className="vps-activity__mention">
                {part.text}
              </span>
            ) : (
              part.text
            ),
          )}
        </p>
      </article>
    </li>
  );
}

function ActivityTime({ time }: { time: Instant }) {
  const now = useNow();
  const locale = useVultoLocale();
  return (
    <time
      className="vps-activity__time"
      dateTime={readInstant(time)?.toISOString()}
      title={formatFullTime(time, locale)}
    >
      {formatRelativeTime(time, { now, locale })}
    </time>
  );
}
