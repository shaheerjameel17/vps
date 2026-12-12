// Accessible text and date formatting helpers for Board (PLT-36, PLT-111, A-35).
import { priorityLabels, taskStatusLabels, type TaskStatus } from "../../glyphs";
import type { BusinessDate } from "../../types";
import { currentDate, parseBusinessDate } from "../businessDate";
import { dateChipName, dateChipTone, formatChipDate } from "../DateChip";
import { formatDuration } from "../duration";
import type { BoardCardProps } from "./types";

/** "Todo, 4 tasks": the group's accessible name. */
export function boardColumnName(name: string, count: number): string {
  return `${name}, ${count} ${count === 1 ? "task" : "tasks"}`;
}

export const isClosedStatus = (status: TaskStatus) =>
  status === "done" || status === "cancelled";

/** An optional date that was given. `null` from a server means there is none. */
export const isSet = <T>(date: T | null | undefined): date is T =>
  date !== undefined && date !== null;

/** What the due date says: "Due 12 Dec, soon", or "No date". */
function dueName(
  dueDate: BusinessDate,
  status: TaskStatus,
  today: BusinessDate,
  locale: string | undefined,
): string {
  const text = formatChipDate(dueDate, today, locale);
  if (parseBusinessDate(dueDate) === null) return text;
  return dateChipName(
    text,
    isClosedStatus(status) ? "default" : dateChipTone(dueDate, today),
  );
}

/** "Created 7 Dec", or "No date". */
function createdText(
  createdOn: BusinessDate,
  today: BusinessDate,
  locale: string | undefined,
): string {
  const text = formatChipDate(createdOn, today, locale);
  return parseBusinessDate(createdOn) === null ? text : `Created ${text}`;
}

/**
 * What the card shows besides its key and title, in words. It is the row's description, so
 * the name stays short and nothing drawn is lost to a screen reader.
 */
export function boardCardDescription(
  {
    status,
    assignee,
    priority,
    dueDate,
    subtasks,
    estimateMinutes,
    labels,
    blockedReason,
    createdOn,
  }: Omit<BoardCardProps, "id" | "taskKey" | "title">,
  { today = currentDate(), locale }: { today?: BusinessDate; locale?: string } = {},
): string {
  return [
    taskStatusLabels[status],
    assignee && `Assigned to ${assignee.name}`,
    blockedReason && `Blocked: ${blockedReason}`,
    priority && `Priority: ${priorityLabels[priority]}`,
    isSet(dueDate) && dueName(dueDate, status, today, locale),
    subtasks && `${subtasks.done} of ${subtasks.total} sub-tasks done`,
    estimateMinutes !== undefined && `Estimate ${formatDuration(estimateMinutes)}`,
    labels?.length && `Labels: ${labels.map((label) => label.name).join(", ")}`,
    isSet(createdOn) && createdText(createdOn, today, locale),
  ]
    .filter(Boolean)
    .join(". ");
}
