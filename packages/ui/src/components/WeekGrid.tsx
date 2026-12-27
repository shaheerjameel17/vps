// Week grid (Linear ENG-006 §3.3, §23.1; DOM-006, DOM-008; PLT-141): a week of time, one
// duration per cell. It is a table of text inputs, so Tab goes to the next day by itself. The
// app passes the time and the capacity and hears each change; the grid adds up what it shows.
import {
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  CheckboxButton,
  CheckboxField,
  Input,
  useLocale,
  VisuallyHidden,
} from "react-aria-components";
import { Check, CircleAlert, Icon, Lock, TriangleAlert } from "../icons";
import type { BusinessDate, Key } from "../types";
import { Announcement } from "./Announcement";
import { dateOfDay, readDay } from "./businessDate";
import { CheckboxMark } from "./Checkbox";
import { formatDayNumber, formatWeekdayDate, weekdayOf } from "./dayMarks";
import { formatDuration, parseDuration } from "./duration";
import { loadingText } from "./loadingText";
import { defaultLoadingRowCount, SkeletonRows } from "./Skeleton";
import { useIsScrollable } from "./useIsScrollable";
import { useToday, useVultoLocale } from "./VultoProvider";

export interface WeekGridRow {
  id: Key;
  /** The task or project. */
  name: string;
  /** A second line under the name, such as the project of a task. */
  description?: string;
  /** Minutes by day, as `{ "2026-12-07": 90 }`. A day without time can be left out. */
  minutes: Readonly<Record<string, number>>;
  /** Whether the row's toggle is on. */
  isToggled?: boolean;
  /** This row can only be read, because it is approved for example. */
  isLocked?: boolean;
}

export interface WeekGridLabels {
  name: string;
  total: string;
  /** Between a total and the capacity: "7:30 of 8:00". */
  of: string;
  /** After the time over capacity: "0:30 over". */
  over: string;
  /** Why the time cannot be changed. */
  locked: string;
  yes: string;
  no: string;
  /** Under the grid while something typed cannot be read. */
  invalid: string;
  empty: string;
}

const defaultLabels: WeekGridLabels = {
  name: "Task",
  total: "Total",
  of: "of",
  over: "over",
  locked: "Approved",
  yes: "Yes",
  no: "No",
  invalid: "Enter up to 24 hours a day, as 1:30, 1.5 or 90m.",
  empty: "No time in this week",
};

export interface WeekGridProps {
  /** Names the grid for assistive technology: "Time, 7 to 13 December". Required. */
  "aria-label": string;
  /** A day of the week shown. The grid runs from the Monday of its week to the Sunday. */
  startDate: BusinessDate;
  rows: readonly WeekGridRow[];
  /** Hears a typed duration, when its cell is left. `null` is no time. */
  onMinutesChange?: (rowKey: Key, date: BusinessDate, minutes: number | null) => void;
  /** Minutes of capacity by day, as `{ "2026-12-07": 480 }`. */
  dayCapacity?: Readonly<Record<string, number>>;
  /** Minutes of capacity in the week. */
  weekCapacity?: number;
  /** Adds a checkbox to every row, with this heading: "Billable". */
  toggleLabel?: string;
  onToggleChange?: (rowKey: Key, isToggled: boolean) => void;
  /** The whole week can only be read. `labels.locked` says why. */
  isLocked?: boolean;
  /** The rows are on their way: with no rows yet, skeleton rows are drawn. */
  isPending?: boolean;
  /** What is on its way, as it reads after "Loading": "time". */
  loadingLabel?: string;
  loadingRowCount?: number;
  /** What to show without rows. */
  renderEmptyState?: () => ReactNode;
  /** The words the grid adds to the data. */
  labels?: Partial<WeekGridLabels>;
}

const daysInWeek = 7;
const maxMinutesInDay = 1440;
/** The cells of a row that take focus: the seven days, then the toggle. */
const toggleColumn = daysInWeek;

const sum = (values: readonly number[]) => values.reduce((all, one) => all + one, 0);

/** Text typed into a cell and not taken yet, or refused. */
type Draft = { text: string; isInvalid: boolean };

/** "8 h 30 m of 8 h, 30 m over". */
function totalText(minutes: number, capacity: number | undefined, copy: WeekGridLabels) {
  const all = formatDuration(minutes);
  if (capacity === undefined) return all;
  const over = minutes - capacity;
  const text = `${all} ${copy.of} ${formatDuration(capacity)}`;
  return over > 0 ? `${text}, ${formatDuration(over)} ${copy.over}` : text;
}

function Total({
  minutes,
  capacity,
  copy,
}: {
  minutes: number;
  capacity?: number | undefined;
  copy: WeekGridLabels;
}) {
  const over = capacity === undefined ? 0 : minutes - capacity;
  return (
    <>
      <VisuallyHidden>{totalText(minutes, capacity, copy)}</VisuallyHidden>
      <span
        className="vps-week-grid__total"
        data-over={over > 0 || undefined}
        aria-hidden="true"
      >
        <span className="vps-week-grid__sum">
          {over > 0 ? <Icon icon={TriangleAlert} size="sm" color="inherit" /> : null}
          {formatDuration(minutes, "grid")}
        </span>
        {capacity === undefined ? null : (
          <span className="vps-week-grid__capacity">
            {over > 0
              ? `${formatDuration(over, "grid")} ${copy.over}`
              : `${copy.of} ${formatDuration(capacity, "grid")}`}
          </span>
        )}
      </span>
    </>
  );
}

function Toggle({
  label,
  isSelected,
  onChange,
}: {
  label: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
}) {
  return (
    <CheckboxField
      aria-label={label}
      className="vps-week-grid__toggle"
      isSelected={isSelected}
      onChange={onChange}
    >
      <CheckboxButton className="vps-checkbox__button">
        <span className="vps-checkbox__box">
          {isSelected ? <CheckboxMark indeterminate={false} /> : null}
        </span>
      </CheckboxButton>
    </CheckboxField>
  );
}

/** Whether an arrow key leaves the text: the caret is at that end, or all of it is selected. */
function isAtEdge(
  { value, selectionStart, selectionEnd }: HTMLInputElement,
  end: number,
) {
  if (selectionStart === 0 && selectionEnd === value.length) return true;
  return (
    selectionStart === selectionEnd && selectionStart === (end > 0 ? value.length : 0)
  );
}

/** A week of durations by task or project, with totals against capacity. */
export function WeekGrid({
  "aria-label": ariaLabel,
  startDate,
  rows,
  onMinutesChange,
  dayCapacity,
  weekCapacity,
  toggleLabel,
  onToggleChange,
  isLocked = false,
  isPending = false,
  loadingLabel,
  loadingRowCount = defaultLoadingRowCount,
  renderEmptyState,
  labels,
}: WeekGridProps) {
  const copy = { ...defaultLabels, ...labels };
  const locale = useVultoLocale();
  const today = useToday();
  const { direction } = useLocale();
  const frame = useRef<HTMLDivElement>(null);
  const scrolls = useIsScrollable(frame, { inline: true });
  const id = useId();
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft | undefined>>>({});
  const [said, setSaid] = useState({ id: 0, text: "" });

  const anyDay = readDay(startDate) ?? readDay(today) ?? 0;
  const monday = anyDay - weekdayOf(anyDay);
  const days = Array.from({ length: daysInWeek }, (_, index) => {
    const day = monday + index;
    return { day, date: dateOfDay(day) };
  });
  const columnCount = daysInWeek + (toggleLabel === undefined ? 2 : 3);

  const minutesOf = (row: WeekGridRow, date: BusinessDate) => row.minutes[date] ?? 0;
  const dayTotal = (date: BusinessDate) => sum(rows.map((row) => minutesOf(row, date)));
  const rowTotal = (row: WeekGridRow) =>
    sum(days.map(({ date }) => minutesOf(row, date)));
  const draftKey = (row: WeekGridRow, date: BusinessDate) => `${date} ${row.id}`;

  const setDraft = (key: string, draft: Draft | undefined) =>
    setDrafts((all) => ({ ...all, [key]: draft }));

  const commit = (row: WeekGridRow, date: BusinessDate) => {
    const key = draftKey(row, date);
    const draft = drafts[key];
    if (!draft) return;
    const isEmpty = draft.text.trim() === "";
    const typed = isEmpty ? 0 : parseDuration(draft.text);
    if (typed === null || typed > maxMinutesInDay) {
      setDraft(key, { ...draft, isInvalid: true });
      return;
    }
    setDraft(key, undefined);
    const change = typed - minutesOf(row, date);
    if (change === 0) return;
    onMinutesChange?.(row.id, date, typed === 0 ? null : typed);
    const capacity = dayCapacity?.[date];
    const total = dayTotal(date) + change;
    if (change > 0 && capacity !== undefined && total > capacity) {
      const text = `${formatWeekdayDate(date, locale)}: ${totalText(total, capacity, copy)}`;
      setSaid((last) => ({ id: last.id + 1, text }));
    }
  };

  /** Focuses the next cell that can be changed in a direction, if there is one. */
  const moveFrom = (cell: HTMLElement, down: number, along: number) => {
    let row = Number(cell.dataset.row) + down;
    let column = Number(cell.dataset.column) + along;
    while (row >= 0 && row < rows.length && column >= 0 && column <= toggleColumn) {
      const input = frame.current?.querySelector<HTMLInputElement>(
        `[data-row="${row}"][data-column="${column}"] input`,
      );
      if (input) {
        input.focus();
        return true;
      }
      row += down;
      column += along;
    }
    return false;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const { target, key } = event;
    if (!(target instanceof HTMLInputElement)) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.nativeEvent.isComposing) return;
    const cell = target.closest<HTMLElement>("[data-row]");
    if (!cell) return;
    const isText = cell.dataset.column !== String(toggleColumn);
    if (key === "Enter" && isText) {
      event.preventDefault();
      // Leaving the cell takes the text. In the last row nothing is left, so it does it here.
      if (!moveFrom(cell, event.shiftKey ? -1 : 1, 0)) {
        target.blur();
        target.focus();
      }
      return;
    }
    if (event.shiftKey) return;
    if (key === "ArrowUp" || key === "ArrowDown") {
      event.preventDefault();
      moveFrom(cell, key === "ArrowDown" ? 1 : -1, 0);
    } else if (key === "ArrowLeft" || key === "ArrowRight") {
      const end = key === "ArrowRight" ? 1 : -1;
      if (isText && !isAtEdge(target, end)) return;
      if (moveFrom(cell, 0, direction === "rtl" ? -end : end)) event.preventDefault();
    }
  };

  const dayCell = (row: WeekGridRow, rowIndex: number, column: number) => {
    const date = days[column]?.date;
    if (!date) return null;
    const minutes = minutesOf(row, date);
    const shown = minutes === 0 ? "" : formatDuration(minutes, "grid");
    if (isLocked || row.isLocked) {
      return (
        <td key={date} className="vps-week-grid__cell">
          <span className="vps-week-grid__value">{shown}</span>
        </td>
      );
    }
    const key = draftKey(row, date);
    const draft = drafts[key];
    return (
      <td
        key={date}
        className="vps-week-grid__cell"
        data-row={rowIndex}
        data-column={column}
      >
        <span className="vps-week-grid__field">
          <Input
            className="vps-control vps-week-grid__input"
            aria-label={`${row.name}, ${formatWeekdayDate(date, locale)}`}
            aria-invalid={draft?.isInvalid || undefined}
            aria-describedby={draft?.isInvalid ? `${id}-invalid` : undefined}
            autoComplete="off"
            value={draft?.text ?? shown}
            onChange={(event) =>
              setDraft(key, { text: event.target.value, isInvalid: false })
            }
            onFocus={(event: FocusEvent<HTMLInputElement>) => event.target.select()}
            onBlur={() => commit(row, date)}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !draft) return;
              // The text goes back, and a dialog around the grid stays open.
              event.preventDefault();
              event.stopPropagation();
              setDraft(key, undefined);
            }}
          />
          {draft?.isInvalid ? (
            <Icon icon={CircleAlert} size="sm" color="inherit" />
          ) : null}
        </span>
      </td>
    );
  };

  const toggleCell = (row: WeekGridRow, rowIndex: number) => {
    if (toggleLabel === undefined) return null;
    if (isLocked || row.isLocked) {
      return (
        <td className="vps-week-grid__cell" data-kind="toggle">
          {row.isToggled ? <Icon icon={Check} size="md" color="inherit" /> : null}
          <VisuallyHidden>{row.isToggled ? copy.yes : copy.no}</VisuallyHidden>
        </td>
      );
    }
    return (
      <td
        className="vps-week-grid__cell"
        data-kind="toggle"
        data-row={rowIndex}
        data-column={toggleColumn}
      >
        <Toggle
          label={`${toggleLabel}, ${row.name}`}
          isSelected={row.isToggled ?? false}
          onChange={(isToggled) => onToggleChange?.(row.id, isToggled)}
        />
      </td>
    );
  };

  const hasRows = rows.length > 0;
  const isInvalid = days.some(({ date }) =>
    rows.some((row) => drafts[draftKey(row, date)]?.isInvalid),
  );
  const loading = loadingText(loadingLabel);

  return (
    <div className="vps-week-grid">
      {isLocked ? (
        <p className="vps-week-grid__note" id={`${id}-locked`}>
          <Icon icon={Lock} size="sm" color="inherit" />
          {copy.locked}
        </p>
      ) : null}
      <div
        ref={frame}
        className="vps-week-grid__frame"
        tabIndex={scrolls ? 0 : undefined}
        role={scrolls ? "group" : undefined}
        aria-label={scrolls ? ariaLabel : undefined}
      >
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys are those of the inputs inside it */}
        <table
          className="vps-week-grid__table"
          aria-label={ariaLabel}
          aria-describedby={isLocked ? `${id}-locked` : undefined}
          aria-busy={isPending || undefined}
          onKeyDown={onKeyDown}
        >
          <thead>
            <tr>
              <th scope="col" className="vps-week-grid__name">
                {copy.name}
              </th>
              {days.map(({ day, date }) => (
                <th
                  key={date}
                  scope="col"
                  className="vps-week-grid__day"
                  aria-current={date === today ? "date" : undefined}
                >
                  <span className="vps-week-grid__weekday">
                    {formatDayNumber(day, locale, { weekday: "short" })}
                  </span>{" "}
                  {formatDayNumber(day, locale, { day: "numeric", month: "short" })}
                </th>
              ))}
              <th scope="col" className="vps-week-grid__day">
                {copy.total}
              </th>
              {toggleLabel === undefined ? null : (
                <th scope="col" className="vps-week-grid__day" data-kind="toggle">
                  {toggleLabel}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id}>
                <th scope="row" className="vps-week-grid__name">
                  <span className="vps-week-grid__title">
                    {row.name}
                    {row.isLocked && !isLocked ? (
                      <>
                        <Icon icon={Lock} size="sm" color="inherit" />
                        <VisuallyHidden>{copy.locked}</VisuallyHidden>
                      </>
                    ) : null}
                  </span>
                  {row.description ? (
                    <span className="vps-week-grid__description">{row.description}</span>
                  ) : null}
                </th>
                {days.map((_, column) => dayCell(row, rowIndex, column))}
                <td className="vps-week-grid__cell">
                  <Total minutes={rowTotal(row)} copy={copy} />
                </td>
                {toggleCell(row, rowIndex)}
              </tr>
            ))}
            {hasRows ? null : (
              <tr>
                <td colSpan={columnCount} className="vps-week-grid__empty">
                  {isPending ? (
                    <>
                      <VisuallyHidden>{loading}</VisuallyHidden>
                      <SkeletonRows shape="table" count={loadingRowCount} />
                    </>
                  ) : (
                    (renderEmptyState?.() ?? copy.empty)
                  )}
                </td>
              </tr>
            )}
          </tbody>
          {hasRows ? (
            <tfoot>
              <tr>
                <th scope="row" className="vps-week-grid__name">
                  {copy.total}
                </th>
                {days.map(({ date }) => (
                  <td key={date} className="vps-week-grid__cell">
                    <Total
                      minutes={dayTotal(date)}
                      capacity={dayCapacity?.[date]}
                      copy={copy}
                    />
                  </td>
                ))}
                <td className="vps-week-grid__cell">
                  <Total
                    minutes={sum(rows.map(rowTotal))}
                    capacity={weekCapacity}
                    copy={copy}
                  />
                </td>
                {toggleLabel === undefined ? null : <td />}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {isInvalid ? (
        <p className="vps-week-grid__note" data-kind="invalid" id={`${id}-invalid`}>
          <Icon icon={CircleAlert} size="sm" color="inherit" />
          {copy.invalid}
        </p>
      ) : null}
      {isInvalid ? <Announcement text={copy.invalid} /> : null}
      {isPending ? <Announcement text={loading} /> : null}
      {said.text ? <Announcement key={said.id} text={said.text} /> : null}
    </div>
  );
}
