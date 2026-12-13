// The Priority icon (Linear ENG-006 §18.3, shapes from §13.4).
import { color } from "../tokens/generated/tokens";
import { Glyph, outline, type GlyphProps } from "./glyph";

export const priorities = ["urgent", "high", "medium", "low", "none"] as const;

export type Priority = (typeof priorities)[number];

export const priorityLabels: Readonly<Record<Priority, string>> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
  none: "None",
};

/** How many of the three bars are filled. */
export const priorityBars = { high: 3, medium: 2, low: 1 } as const;

/** The colour tokens each priority is drawn with. */
export const priorityColors = {
  urgent: { shape: color.status.warning.icon, mark: color.icon.inverse },
  high: { filled: color.icon.default, unfilled: color.icon.muted },
  medium: { filled: color.icon.default, unfilled: color.icon.muted },
  low: { filled: color.icon.default, unfilled: color.icon.muted },
  none: { dashes: color.icon.muted },
} as const;

export interface PriorityIconProps extends GlyphProps {
  priority: Priority;
}

// Three bars on a shared baseline, rising left to right.
const bars = [
  { x: 1.5, y: 9, height: 5 },
  { x: 6.5, y: 6, height: 8 },
  { x: 11.5, y: 3, height: 11 },
] as const;

/** Renders the bar or urgent glyph for a priority level. */
export function PriorityIcon({ priority, ...rest }: PriorityIconProps) {
  return (
    <Glyph
      {...rest}
      defaultLabel={`Priority: ${priorityLabels[priority]}`}
      data={{ "data-priority": priority }}
    >
      {priority === "urgent" ? (
        <>
          <rect
            x="1"
            y="1"
            width="14"
            height="14"
            rx="3"
            fill={priorityColors.urgent.shape}
          />
          <path
            d="M8 4.5V9"
            fill="none"
            {...outline}
            stroke={priorityColors.urgent.mark}
          />
          <circle cx="8" cy="11.5" r="1" fill={priorityColors.urgent.mark} />
        </>
      ) : null}
      {priority === "none" ? (
        <path
          d="M2 8H5M6.5 8H9.5M11 8H14"
          fill="none"
          {...outline}
          stroke={priorityColors.none.dashes}
          strokeLinecap="butt"
        />
      ) : null}
      {priority === "high" || priority === "medium" || priority === "low"
        ? bars.map((bar, index) => (
            <rect
              key={bar.x}
              {...bar}
              width="3"
              rx="0.75"
              fill={
                index < priorityBars[priority]
                  ? priorityColors[priority].filled
                  : priorityColors[priority].unfilled
              }
            />
          ))
        : null}
    </Glyph>
  );
}
