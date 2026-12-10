// Skeleton rows (Linear ENG-006 §5, §6, §7; PLT-71, PLT-83), shared by the Table's own
// loading state and by Loading state. A row is as high as the row it stands in for, which it
// takes from the density tokens. Everything here is decorative.
import { loadingText } from "./loadingText";
import "./Skeleton.css";

export type SkeletonShape = "list" | "table";

/** How many skeleton rows the loading states draw. */
export const defaultLoadingRowCount = 6;

/** A list row is a glyph, a title and a chip at the end; a table row is four cells. */
const bars: Record<SkeletonShape, readonly string[]> = {
  list: ["leading", "title", "space", "trailing"],
  table: ["first", "second", "third", "fourth"],
};

export function SkeletonRows({ shape, count }: { shape: SkeletonShape; count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, row) => (
        <div className="vps-skeleton-row" data-shape={shape} key={row} aria-hidden="true">
          {bars[shape].map((bar) =>
            bar === "space" ? (
              <span className="vps-skeleton-space" key={bar} />
            ) : (
              <span className="vps-skeleton-bar" data-bar={bar} key={bar} />
            ),
          )}
        </div>
      ))}
    </>
  );
}

export interface SkeletonProps {
  /** What is on its way, as it reads after "Loading": "tasks in Todo". */
  label: string;
  /** `list` rows are a glyph, a title and a chip; `table` rows are four cells. */
  shape?: SkeletonShape;
  /** How many rows. */
  rows?: number;
}

/**
 * Skeleton rows for a part of a view that loads on its own, such as a board's column. It is
 * named but does not announce itself; for a whole list or table, use LoadingState.
 */
export function Skeleton({
  label,
  shape = "list",
  rows = defaultLoadingRowCount,
}: SkeletonProps) {
  return (
    <div className="vps-skeleton" role="img" aria-label={loadingText(label)}>
      <SkeletonRows shape={shape} count={rows} />
    </div>
  );
}
