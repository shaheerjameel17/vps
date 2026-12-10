// What the "Custom glyphs" section of the Icons page shows (PLT-58): every status and
// every priority with the tokens it is drawn with. Token names are found from the
// colour each component actually uses, so the page cannot drift from the glyph.
import {
  priorities,
  priorityLabels,
  taskStatusLabels,
  taskStatuses,
  tokenNames,
  type IconSize,
  type Priority,
  type TaskStatus,
} from "@vps/ui";
import { priorityColors, taskStatusColors } from "@vps/ui/internal";

export interface GlyphRow<Id extends string> {
  id: Id;
  label: string;
  /** The colour tokens, by name, in the order they are drawn. */
  tokens: string[];
}

export const glyphSizes: readonly IconSize[] = ["sm", "md", "lg"];

/** `var(--color-icon-muted)` becomes `color.icon.muted`. */
export function tokenNameOf(reference: string): string {
  const found = tokenNames.find(
    (name) => reference === `var(--${name.replaceAll(".", "-")})`,
  );
  if (!found) throw new Error(`No token for "${reference}"`);
  return found;
}

const unique = (references: readonly string[]) => [
  ...new Set(references.map(tokenNameOf)),
];

export const buildStatusRows = (): GlyphRow<TaskStatus>[] =>
  taskStatuses.map((id) => ({
    id,
    label: taskStatusLabels[id],
    tokens: unique(
      id === "done" || id === "cancelled"
        ? [taskStatusColors[id], "var(--color-icon-inverse)"]
        : [taskStatusColors[id]],
    ),
  }));

export const buildPriorityRows = (): GlyphRow<Priority>[] =>
  priorities.map((id) => ({
    id,
    label: priorityLabels[id],
    tokens: unique(Object.values(priorityColors[id])),
  }));
