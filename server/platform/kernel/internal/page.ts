import { sql, type RawBuilder, type SqlBool } from "kysely";
import { z } from "zod";
import { AppError } from "./errors";

const cursorSchema = z.tuple([z.string(), z.uuid()]);

export type PageRequest = { limit: number; cursor?: string | undefined; sort: string };

/**
 * Pages by the last row seen (ARC-003 §5): the sort value, then the id for equal values. A
 * leading "-" in the sort reverses the order.
 */
export function pageBy(
  columns: { value: string; id: string },
  { limit, cursor, sort }: PageRequest,
) {
  const isDescending = sort.startsWith("-");
  const direction: "asc" | "desc" = isDescending ? "desc" : "asc";
  const after = cursor === undefined ? undefined : readCursor(cursor);
  const row = sql`(${sql.ref(columns.value)}, ${sql.ref(columns.id)})`;
  const condition: RawBuilder<SqlBool> =
    after === undefined
      ? sql`true`
      : sql`${row} ${sql.raw(isDescending ? "<" : ">")} (${after[0]}, ${after[1]}::uuid)`;
  return {
    direction,
    condition,
    /** One more than asked for tells whether another page follows. */
    limit: limit + 1,
    toPage<Row, Item>(
      rows: Row[],
      key: (row: Row) => [value: string, id: string],
      toItem: (row: Row) => Item,
    ): { items: Item[]; nextCursor: string | null } {
      const shown = rows.slice(0, limit);
      const last = shown.at(-1);
      const nextCursor =
        rows.length > limit && last !== undefined
          ? Buffer.from(JSON.stringify(key(last))).toString("base64url")
          : null;
      return { items: shown.map(toItem), nextCursor };
    },
  };
}

function readCursor(cursor: string): [string, string] {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(cursor, "base64url").toString()));
  } catch {
    throw new AppError("VALIDATION_FAILED", {
      issues: [{ path: "cursor", message: "This is not a cursor of this list." }],
    });
  }
}
