// Day load strip (Linear ENG-006 §3.3, §8, §23.2; DOM-007 §7; PLT-140): a person's load for
// each day against what they can take, with the new allocation marked, for the Allocate
// dialog. The app passes the capacity and the minutes; nothing here decides a conflict.
//
// The drawing is hidden from assistive technology and a list says the same, day by day.
import { useId, type CSSProperties } from "react";
import { VisuallyHidden } from "react-aria-components";
import { Icon, TriangleAlert } from "../icons";
import type { BusinessDate, Key } from "../types";
import { readDay } from "./businessDate";
import { formatDayNumber, formatWeekdayDate, weekdayOf } from "./dayMarks";
import { formatDuration } from "./duration";
import type { LabelChipColor } from "./LabelChip";
import { useVultoLocale } from "./VultoProvider";

export interface DayLoadProject {
  id: Key;
  /** The project's name or key, shown in the legend: "Northwind Portal". */
  name: string;
  /** The project's categorical colour. Neutral unless set. */
  color?: LabelChipColor;
  /** The allocation being added. It is drawn solid and on top, and the legend says "new". */
  isNew?: boolean;
}

export interface DayLoad {
  date: BusinessDate;
  /** What the person can take that day, in whole minutes. 0 on a day they do not work. */
  capacityMinutes: number;
  /** The minutes for each project that has any, by the project's `id`. */
  minutes: Readonly<Record<Key, number | undefined>>;
  /** Why the person does not work that day: "Public holiday", "Annual leave". */
  closedLabel?: string;
}

/** The words of the strip, to translate or change them. */
export interface DayLoadStripLabels {
  capacity: string;
  closed: string;
  /** After the name of the project being added: "Harbour audit (new)". */
  newAllocation: string;
  overCapacity: string;
}

export const defaultDayLoadStripLabels: DayLoadStripLabels = {
  capacity: "Capacity",
  closed: "Not a working day",
  newAllocation: "new",
  overCapacity: "Over capacity",
};

export interface DayLoadStripProps {
  /** Names the strip for assistive technology: "Bilal Ahmed, 14 to 25 December". Required. */
  "aria-label": string;
  /** The days, in order: two to six weeks fit a `lg` dialog. */
  days: readonly DayLoad[];
  /** The projects in the days, in the order they stack from the bottom. */
  projects: readonly DayLoadProject[];
  labels?: Partial<DayLoadStripLabels>;
}

const wholeMinutes = (value: number | undefined) =>
  value !== undefined && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;

interface DrawnDay {
  date: BusinessDate;
  day: number;
  capacity: number;
  load: number;
  over: number;
  isClosed: boolean;
  parts: { project: DayLoadProject; minutes: number }[];
  text: string;
}

/** A share of the strip's height, as a custom property for the stylesheet. */
const share = (minutes: number, scale: number) =>
  ({ "--share": scale > 0 ? minutes / scale : 0 }) as CSSProperties;

/** Daily load against capacity, stacked by project, with the new allocation marked. */
export function DayLoadStrip({
  "aria-label": ariaLabel,
  days,
  projects,
  labels,
}: DayLoadStripProps) {
  const locale = useVultoLocale();
  const overId = useId();
  const copy = { ...defaultDayLoadStripLabels, ...labels };
  // The new allocation stacks on top, so what goes over the line is what is being added.
  const stacked = [
    ...projects.filter((project) => !project.isNew),
    ...projects.filter((project) => project.isNew),
  ];
  const nameOf = ({ name, isNew }: DayLoadProject) =>
    isNew ? `${name} (${copy.newAllocation})` : name;

  const drawn = days.flatMap((entry): DrawnDay[] => {
    const day = readDay(entry.date);
    if (day === null) return [];
    const capacity = wholeMinutes(entry.capacityMinutes);
    const parts = stacked
      .map((project) => ({ project, minutes: wholeMinutes(entry.minutes[project.id]) }))
      .filter(({ minutes }) => minutes > 0);
    const load = parts.reduce((total, { minutes }) => total + minutes, 0);
    const over = Math.max(0, load - capacity);
    const isClosed = capacity === 0;
    const text = [
      `${formatWeekdayDate(entry.date, locale)}: ${
        isClosed
          ? (entry.closedLabel ?? copy.closed)
          : `${formatDuration(load)} of ${formatDuration(capacity)}`
      }`,
      ...parts.map(
        ({ project, minutes }) => `${nameOf(project)} ${formatDuration(minutes)}`,
      ),
      ...(over > 0 ? [`${copy.overCapacity} by ${formatDuration(over)}`] : []),
    ].join(", ");
    return [{ date: entry.date, day, capacity, load, over, isClosed, parts, text }];
  });
  const scale = Math.max(
    ...drawn.map(({ capacity, load }) => Math.max(capacity, load)),
    0,
  );
  const overDays = drawn.filter(({ over }) => over > 0);

  return (
    <div className="vps-day-load" role="group" aria-label={ariaLabel}>
      <VisuallyHidden>
        <ol>
          {drawn.map(({ date, text }) => (
            <li key={date}>{text}</li>
          ))}
        </ol>
      </VisuallyHidden>
      <div
        className="vps-day-load__days"
        aria-hidden="true"
        style={{ "--days": drawn.length } as CSSProperties}
      >
        {drawn.map(({ date, day, capacity, over, isClosed, parts, text }, index) => (
          <div
            key={date}
            className="vps-day-load__day"
            data-closed={isClosed ? "" : undefined}
            data-over={over > 0 ? "" : undefined}
            title={text}
          >
            <span className="vps-day-load__alert">
              {over > 0 ? <Icon icon={TriangleAlert} size="sm" color="inherit" /> : null}
            </span>
            <span className="vps-day-load__plot">
              {parts.map(({ project, minutes }) => (
                <span
                  key={project.id}
                  className="vps-day-load__part vps-bar vps-cat"
                  data-color={project.color}
                  data-new={project.isNew ? "" : undefined}
                  style={share(minutes, scale)}
                />
              ))}
              {isClosed ? null : (
                <span className="vps-day-load__capacity" style={share(capacity, scale)} />
              )}
            </span>
            <span className="vps-day-load__weekday">
              {formatDayNumber(day, locale, { weekday: "narrow" })}
            </span>
            {/* The date is written once for each week, where the week starts. */}
            <span className="vps-day-load__date">
              {index === 0 || weekdayOf(day) === 0
                ? formatDayNumber(day, locale, { day: "numeric", month: "short" })
                : null}
            </span>
          </div>
        ))}
      </div>
      <ul className="vps-day-load__legend" aria-hidden="true">
        {stacked.map((project) => (
          <li key={project.id} className="vps-day-load__legend-item">
            <span
              className="vps-day-load__swatch vps-day-load__part vps-bar vps-cat"
              data-color={project.color}
              data-new={project.isNew ? "" : undefined}
            />
            {nameOf(project)}
          </li>
        ))}
        <li className="vps-day-load__legend-item">
          <span className="vps-day-load__swatch" data-mark="capacity" />
          {copy.capacity}
        </li>
        {drawn.some(({ isClosed }) => isClosed) ? (
          <li className="vps-day-load__legend-item">
            <span className="vps-day-load__swatch" data-mark="closed" />
            {copy.closed}
          </li>
        ) : null}
      </ul>
      {overDays.length > 0 ? (
        <div className="vps-day-load__over">
          <span id={overId} className="vps-day-load__over-label">
            <Icon icon={TriangleAlert} size="sm" color="inherit" />
            {copy.overCapacity}
          </span>
          <ul className="vps-day-load__over-days" aria-labelledby={overId}>
            {overDays.map(({ date, over }) => (
              <li key={date}>
                {formatWeekdayDate(date, locale)} +{formatDuration(over)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
