// The Task status icon (Linear ENG-006 §18.2). The six statuses are DOM-005 §4's.
import { color } from "../tokens/generated/tokens";
import { Glyph, outline, type GlyphProps } from "./glyph";

export const taskStatuses = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
  "cancelled",
] as const;

export type TaskStatus = (typeof taskStatuses)[number];

export const taskStatusLabels: Readonly<Record<TaskStatus, string>> = {
  backlog: "Backlog",
  todo: "Todo",
  in_progress: "In progress",
  in_review: "In review",
  done: "Done",
  cancelled: "Cancelled",
};

/** The colour token each status is drawn with. */
export const taskStatusColors = {
  backlog: color.icon.muted,
  todo: color.icon.muted,
  in_progress: color.status.attention.icon,
  in_review: color.status.info.icon,
  done: color.status.success.icon,
  cancelled: color.icon.muted,
} as const satisfies Record<TaskStatus, string>;

export interface TaskStatusIconProps extends GlyphProps {
  status: TaskStatus;
}

// Eight arcs of 22.5 degrees with a gap of the same size, so the dashes need no dash
// pattern and keep their shape at every size.
const dashes = Array.from({ length: 8 }, (_, index) => {
  const point = (degrees: number) => {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return `${(8 + 6 * Math.cos(radians)).toFixed(3)} ${(8 + 6 * Math.sin(radians)).toFixed(3)}`;
  };
  return `M${point(index * 45)}A6 6 0 0 1 ${point(index * 45 + 22.5)}`;
}).join("");

// A pie inside the ring, clockwise from twelve o'clock.
const half = "M8 8V5A3 3 0 0 1 8 11Z";
const threeQuarters = "M8 8V5A3 3 0 1 1 5 8Z";

/** Renders the status glyph for a task status token. */
export function TaskStatusIcon({ status, ...rest }: TaskStatusIconProps) {
  const tone = taskStatusColors[status];
  return (
    <Glyph
      {...rest}
      defaultLabel={`Status: ${taskStatusLabels[status]}`}
      data={{ "data-status": status }}
    >
      {status === "backlog" ? (
        <path d={dashes} fill="none" {...outline} stroke={tone} strokeLinecap="butt" />
      ) : null}
      {status === "todo" ? (
        <circle cx="8" cy="8" r="6" fill="none" {...outline} stroke={tone} />
      ) : null}
      {status === "in_progress" || status === "in_review" ? (
        <>
          <circle cx="8" cy="8" r="6" fill="none" {...outline} stroke={tone} />
          <path d={status === "in_progress" ? half : threeQuarters} fill={tone} />
        </>
      ) : null}
      {status === "done" || status === "cancelled" ? (
        <>
          <circle cx="8" cy="8" r="7" fill={tone} />
          <path
            d={
              status === "done"
                ? "M5 8.25L7.25 10.5L11 5.75"
                : "M5.75 5.75L10.25 10.25M10.25 5.75L5.75 10.25"
            }
            fill="none"
            {...outline}
            stroke={color.icon.inverse}
          />
        </>
      ) : null}
    </Glyph>
  );
}
