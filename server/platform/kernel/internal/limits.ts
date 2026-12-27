import { createHmac } from "node:crypto";
import { sql } from "kysely";
import type { DB } from "../db/types";
import type { Database } from "./database";
import { AppError } from "./errors";

const minute = 60;

/**
 * How often one person or one email address may do something, wherever they are. The limits per
 * network address are Better Auth's own, in server/platform/identity.
 */
export const limits = {
  /** Commands of one signed-in person. */
  command: { attempts: 120, seconds: minute },
  /** Sign-ins with a password, right or wrong, to one email address. */
  password: { attempts: 10, seconds: 15 * minute },
  /** Requests for a mail to one email address: a new password, or a verification. */
  mail: { attempts: 5, seconds: 60 * minute },
} satisfies Record<string, Limit>;

type Limit = { attempts: number; seconds: number };
export type Limits = Record<keyof typeof limits, Limit>;

/** Counts one attempt, and refuses it when there were too many. */
export type CountAttempt = (
  database: Database,
  limit: keyof Limits,
  subject: string,
) => Promise<void>;

/** The key makes the hash useless to somebody who has the table and guesses addresses. */
export const createAttemptCounter =
  (secret: string, values: Limits = limits): CountAttempt =>
  async (database, limit, subject) => {
    const { attempts, seconds } = values[limit];
    const hash = createHmac("sha256", secret).update(`${limit}:${subject}`).digest("hex");
    // A transaction of its own, so a refused attempt counts as well, and the lock on the row
    // is gone before the command takes any other (DOM-010 §5).
    const { rows } = await sql<{ count: number; wait: number }>`
      insert into kernel.rate_limit as counter (key, count, ends_at)
      values (${`${limit}:${hash}`}, 1, now() + make_interval(secs => ${seconds}))
      on conflict (key) do update set
        count = case when counter.ends_at > now() then counter.count + 1 else 1 end,
        ends_at = case when counter.ends_at > now() then counter.ends_at
          else excluded.ends_at end
      returning count, ceil(extract(epoch from ends_at - now()))::int as wait`.execute(
      database.unscoped<DB>(),
    );
    const [counted] = rows;
    if (!counted || counted.count > attempts) {
      throw new AppError("RATE_LIMITED", { retryAfterSeconds: counted?.wait ?? seconds });
    }
  };
