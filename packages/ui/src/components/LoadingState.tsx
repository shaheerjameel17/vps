// Loading state (Linear ENG-006 §6, §7, §8; PLT-83): skeleton rows where a list or a table
// is on its way, and the spinner where an area is too small for rows. The area is busy, the
// drawing is hidden from assistive technology, and "Loading <label>" is said once.
import { Announcement } from "./Announcement";
import "./LoadingState.css";
import { defaultLoadingRowCount, SkeletonRows } from "./Skeleton";
import { SpinnerGlyph } from "./Spinner";

export const loadingShapes = ["list", "table", "spinner"] as const;
export type LoadingShape = (typeof loadingShapes)[number];

/** What a screen reader hears: "Loading tasks". */
export const loadingText = (label: string) => `Loading ${label}`;

export interface LoadingStateProps {
  /** What is on its way, as it reads after "Loading": "tasks", "the capacity table". */
  label: string;
  /** `list` and `table` draw skeleton rows; `spinner` is for a small area. */
  shape?: LoadingShape;
  /** How many skeleton rows. */
  rows?: number;
}

export function LoadingState({
  label,
  shape = "list",
  rows = defaultLoadingRowCount,
}: LoadingStateProps) {
  return (
    <div className="vps-loading" data-shape={shape}>
      {/* The announcement sits beside the busy area: a screen reader may hold back what
      changes inside one. */}
      <div className="vps-loading__area" aria-busy="true">
        {shape === "spinner" ? (
          <SpinnerGlyph size="md" />
        ) : (
          <SkeletonRows shape={shape} count={rows} />
        )}
      </div>
      <Announcement text={loadingText(label)} />
    </div>
  );
}
