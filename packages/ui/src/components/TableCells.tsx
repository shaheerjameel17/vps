// Table cell renderers (Linear ENG-006 §4, §6, §13.3, §13.4, §16 items 3 and 5; PLT-71). Each is a
// `TableCell` made for one kind of value, built from the components that already exist, so a
// table looks like the lists and the property rows beside it. Every one shows an empty value as
// "—" with the accessible name "None", as the property row does (PLT-70).
import type { ReactNode } from "react";
import {
  PriorityIcon,
  priorityLabels,
  type Priority,
  TaskStatusIcon,
  taskStatusLabels,
  type TaskStatus,
} from "../glyphs";
import type { BusinessDate, LabelValue, Person } from "../types";
import { Avatar } from "./Avatar";
import { DateChip } from "./DateChip";
import { formatDuration } from "./duration";
import { LabelChip } from "./LabelChip";
import { emptyValueMark, emptyValueName } from "./PropertyRow";
import { StatusLabel, type StatusLabelTone } from "./StatusLabel";
import { TableCell, type TableAlign } from "./Table";
import "./TableCells.css";

/** A value that is not set: the mark for the eye, and "None" for a screen reader. */
export function EmptyCellValue() {
  return (
    <span className="vps-table-empty">
      <span className="vps-table-empty__mark" aria-hidden="true">
        {emptyValueMark}
      </span>
      <span className="vps-table-empty__none">{emptyValueName}</span>
    </span>
  );
}

const isBlank = (value: string | undefined) => value === undefined || value === "";

export interface TextCellProps {
  /** The text. One line: a long text ends in an ellipsis, and the whole text is in the title. Blank is empty. */
  children?: string;
  /** Muted text, for a secondary column such as a role or a code. */
  isMuted?: boolean;
}

/** Text. It truncates; the whole text is in the title attribute, and in the cell's content. */
export function TextCell({ children, isMuted }: TextCellProps) {
  return (
    <TableCell>
      {isBlank(children) ? (
        <EmptyCellValue />
      ) : (
        <span
          className="vps-table-text"
          data-muted={isMuted ? "" : undefined}
          title={children}
        >
          {children}
        </span>
      )}
    </TableCell>
  );
}

export interface NumberCellProps {
  /** The number. Leave it out for a value that is not set. */
  value?: number;
  /** Turns the number into text: `(n) => `${Math.round(n * 100)}%``. A plain number by default. */
  format?: (value: number) => string;
  /** A unit after the number, in muted text and in the cell's name: "pts". Use `DurationCell` for time. */
  unit?: string;
}

const defaultNumberFormat = new Intl.NumberFormat();

/**
 * A number: `type.numeric`, tabular figures, right-aligned. Set `align="end"` on its
 * `TableColumn` so the header sits over the figures. A unit is part of what is said.
 */
export function NumberCell({
  value,
  format = (number) => defaultNumberFormat.format(number),
  unit,
}: NumberCellProps) {
  return (
    <TableCell align="end" isNumeric>
      {value === undefined ? (
        <EmptyCellValue />
      ) : (
        <span className="vps-table-number">
          {format(value)}
          {unit ? <span className="vps-table-number__unit">{unit}</span> : null}
        </span>
      )}
    </TableCell>
  );
}

export interface DurationCellProps {
  /** The duration in whole minutes (DOM-008). Leave it out for a value that is not set. */
  minutes?: number;
}

/**
 * A duration: `2:30`, in the numeric type and right-aligned, as `NumberCell` is. A screen
 * reader hears "2 h 30 m" (§19.6). Set `align="end"` on its `TableColumn`.
 */
export function DurationCell({ minutes }: DurationCellProps) {
  return (
    <TableCell align="end" isNumeric>
      {minutes === undefined ? (
        <EmptyCellValue />
      ) : (
        <span className="vps-table-number">
          <span aria-hidden="true">{formatDuration(minutes, "grid")}</span>
          <span className="vps-table-spoken">{formatDuration(minutes)}</span>
        </span>
      )}
    </TableCell>
  );
}

export interface PersonCellProps {
  /** The person: "Ada Lovelace". The name is the cell's text and the avatar's source. None, or a blank name, is empty. */
  person?: Person;
}

/** An avatar and a name. The avatar is decorative: the name already says who it is. */
export function PersonCell({ person }: PersonCellProps) {
  return (
    <TableCell>
      {person === undefined || isBlank(person.name) ? (
        <EmptyCellValue />
      ) : (
        <>
          <Avatar name={person.name} src={person.avatarSrc} decorative />
          <span className="vps-table-text" title={person.name}>
            {person.name}
          </span>
        </>
      )}
    </TableCell>
  );
}

export interface LabelsCellProps {
  /** The labels: the text and a colour key. None is empty. */
  labels?: readonly LabelValue[];
}

/** Label chips side by side. They are cut at the cell's edge, never wrapped. */
export function LabelsCell({ labels }: LabelsCellProps) {
  return (
    <TableCell>
      {labels && labels.length > 0 ? (
        <span className="vps-table-chips">
          {labels.map((label) => (
            <LabelChip key={label.name} color={label.color}>
              {label.name}
            </LabelChip>
          ))}
        </span>
      ) : (
        <EmptyCellValue />
      )}
    </TableCell>
  );
}

export interface StatusCellProps {
  /** The status in words: "On leave". Required, so colour is never the only signal. Blank is empty. */
  children?: ReactNode;
  tone?: StatusLabelTone;
}

/** A status label: a coloured dot and the word. */
export function StatusCell({ children, tone }: StatusCellProps) {
  return (
    <TableCell>
      {children === undefined || children === "" ? (
        <EmptyCellValue />
      ) : (
        <StatusLabel tone={tone}>{children}</StatusLabel>
      )}
    </TableCell>
  );
}

export interface TaskStatusCellProps {
  /** A task status. The glyph is drawn and its name is the text beside it. None is empty. */
  status?: TaskStatus;
}

/** The task status glyph and its name. */
export function TaskStatusCell({ status }: TaskStatusCellProps) {
  return (
    <TableCell>
      {status === undefined ? (
        <EmptyCellValue />
      ) : (
        <>
          <TaskStatusIcon status={status} decorative />
          <span className="vps-table-text">{taskStatusLabels[status]}</span>
        </>
      )}
    </TableCell>
  );
}

export interface PriorityCellProps {
  /** A priority. The glyph is drawn and its name is the text beside it. None is empty. */
  priority?: Priority;
}

/** The priority glyph and its name. */
export function PriorityCell({ priority }: PriorityCellProps) {
  return (
    <TableCell>
      {priority === undefined ? (
        <EmptyCellValue />
      ) : (
        <>
          <PriorityIcon priority={priority} decorative />
          <span className="vps-table-text">{priorityLabels[priority]}</span>
        </>
      )}
    </TableCell>
  );
}

export interface DateCellProps {
  /** A business date. Leave it out for no date. A value that is not one shows "No date". */
  date?: BusinessDate;
  /** Today, for the tone. Today on the user's calendar unless set. */
  today?: BusinessDate;
  align?: TableAlign;
}

/** A date chip: an outlined pill with a glyph and a tone of default, soon or overdue. */
export function DateCell({ date, today, align }: DateCellProps) {
  return (
    <TableCell align={align}>
      {date === undefined || date === null ? (
        <EmptyCellValue />
      ) : (
        <DateChip date={date} today={today} />
      )}
    </TableCell>
  );
}
