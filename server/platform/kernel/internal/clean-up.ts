import { sql, type RawBuilder } from "kysely";
import type { Database } from "./database";
import { describeError, type Logger } from "./logger";

/** Rows of one table that nobody needs after a while. */
export type OldRows = {
  /** The table, for the log. */
  name: string;
  /** Deletes at most this many. The periods are in `kernel.clean_up_before`. */
  deleteSome: (limit: number) => RawBuilder<unknown>;
};

/** Small, so that each statement holds its locks for a moment only. */
const batchSize = 1000;
/** What is left after so many waits for the next day. */
const maxBatches = 100;

/** Runs as vps_maintenance, whose policies reach the old rows only (ADR-005). */
export async function cleanUp(options: {
  maintenance: Database;
  oldRows: readonly OldRows[];
  logger: Logger;
  size?: number;
}): Promise<void> {
  const { maintenance, oldRows, logger, size = batchSize } = options;
  for (const { name, deleteSome } of oldRows) {
    let deleted = 0;
    try {
      for (let batch = 0; batch < maxBatches; batch += 1) {
        const result = await deleteSome(size).execute(maintenance.unscoped());
        const count = Number(result.numAffectedRows ?? 0);
        deleted += count;
        if (count < size) break;
      }
      logger.info({ event: "clean-up.done", table: name, deleted });
    } catch (error) {
      // One table that fails does not keep the others from being cleaned.
      const problem = describeError(error);
      logger.error({ event: "clean-up.failed", table: name, deleted, ...problem });
    }
  }
}

export const oldKernelRows: readonly OldRows[] = [
  {
    name: "kernel.idempotency_key",
    deleteSome: (limit) => sql`
      delete from kernel.idempotency_key where id in (
        select id from kernel.idempotency_key
        where created_at < kernel.clean_up_before('idempotency_key')
        order by created_at limit ${limit})`,
  },
  {
    name: "kernel.rate_limit",
    // The age twice: somebody may start a new window between the two steps.
    deleteSome: (limit) => sql`
      delete from kernel.rate_limit where key in (
        select key from kernel.rate_limit
        where ends_at < kernel.clean_up_before('expired')
        order by ends_at limit ${limit})
      and ends_at < kernel.clean_up_before('expired')`,
  },
];
