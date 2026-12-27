import { sql } from "kysely";
import { describeError, newUuid, type Database, type Logger } from "../../kernel/public";
import type { DB } from "../db/types";
import type { JobEnvelope, JobHandler } from "./queue";

export const maxAttempts = 10;
/**
 * Longer than any transaction may live (kernel, `transactionSeconds`), so a claim older than
 * this belongs to a drain that crashed.
 */
export const leaseSeconds = 60;

export type DrainOptions = {
  /** Claims jobs, and may do nothing else (role vps_maintenance). */
  maintenance: Database;
  /** Runs the handlers, as the application role inside the job's organization. */
  application: Database;
  handlers: readonly JobHandler[];
  logger: Logger;
  /** Stops after this many jobs, so one request never carries a whole backlog. */
  limit?: number;
};

type ClaimedJob = Awaited<ReturnType<typeof claimNext>>;

/** Runs due jobs one after another. Any number of drains may run at the same time. */
export async function drainJobs(options: DrainOptions): Promise<number> {
  const { limit = 50 } = options;
  await buryCrashedJobs(options);
  let count = 0;
  while (count < limit) {
    const job = await claimNext(options.maintenance);
    if (!job) break;
    await runJob(options, job);
    count += 1;
  }
  return count;
}

/** One job at a time: the lease then covers one handler, not a queue of them. */
async function claimNext(maintenance: Database) {
  const db = maintenance.unscoped<DB>();
  return db
    .updateTable("jobs.job")
    .set({
      status: "running",
      claimId: newUuid(),
      attempts: sql`attempts + 1`,
      leaseUntil: sql`now() + make_interval(secs => ${leaseSeconds})`,
    })
    .where("id", "=", (query) =>
      query
        .selectFrom("jobs.job")
        .select("id")
        .where((where) =>
          where.or([
            where.and([
              where("status", "=", "pending"),
              where("runAt", "<=", sql<Date>`now()`),
            ]),
            where.and([
              where("status", "=", "running"),
              where("leaseUntil", "<", sql<Date>`now()`),
              where("attempts", "<", maxAttempts),
            ]),
          ]),
        )
        .orderBy("runAt")
        .limit(1)
        // The marker of a running handler holds a key lock on its job. The usual "for update"
        // would skip that job for ever if the handler hung; this lock does not meet it.
        .forNoKeyUpdate()
        .skipLocked(),
    )
    .returningAll()
    .executeTakeFirst();
}

/** A job whose last attempt never reported back is dead, not forgotten. */
async function buryCrashedJobs({ maintenance, logger }: DrainOptions): Promise<void> {
  const buried = await maintenance
    .unscoped<DB>()
    .updateTable("jobs.job")
    .set({
      status: "dead",
      claimId: null,
      leaseUntil: null,
      finishedAt: sql`now()`,
      lastError: "lease expired",
    })
    .where("status", "=", "running")
    .where("leaseUntil", "<", sql<Date>`now()`)
    .where("attempts", ">=", maxAttempts)
    .returning(["id", "name", "orgId"])
    .execute();
  for (const job of buried) {
    logger.error({
      event: "job.dead",
      jobId: job.id,
      job: job.name,
      organizationId: job.orgId,
    });
  }
}

async function runJob(
  options: DrainOptions,
  job: NonNullable<ClaimedJob>,
): Promise<void> {
  const { logger } = options;
  const line = {
    jobId: job.id,
    job: job.name,
    organizationId: job.orgId,
    requestId: job.correlationId,
    attempt: job.attempts,
  };
  const startedAt = performance.now();
  try {
    const handlers = options.handlers.filter(
      (handler) => handler.job.name === job.name && handler.job.version === job.version,
    );
    if (handlers.length === 0) throw new Error(`No handler for ${job.name}.`);
    for (const handler of handlers) await runHandler(options, handler, job);
    await settle(options, job, { status: "done", finishedAt: sql`now()` });
    logger.info({
      event: "job.done",
      ...line,
      milliseconds: Math.round(performance.now() - startedAt),
    });
  } catch (error) {
    const isDead = job.attempts >= maxAttempts;
    const problem = describeError(error);
    await settle(options, job, {
      status: isDead ? "dead" : "pending",
      finishedAt: isDead ? sql`now()` : null,
      runAt: sql`now() + make_interval(secs => ${retryDelaySeconds(job.attempts)})`,
      lastError: [problem.error, problem.code, problem.at].filter(Boolean).join(" "),
    });
    logger.error({ event: isDead ? "job.dead" : "job.failed", ...line, ...problem });
  }
}

/** 5 s, 10 s, 20 s … up to an hour. */
export function retryDelaySeconds(attempts: number): number {
  return Math.min(5 * 2 ** (attempts - 1), 3600);
}

/**
 * The marker and the handler's writes commit together. When a slow drain and its successor
 * meet on the same job, the second insert waits for the first and then finds the marker.
 */
async function runHandler(
  { application }: DrainOptions,
  handler: JobHandler,
  job: NonNullable<ClaimedJob>,
): Promise<void> {
  const context = {
    organizationId: job.orgId,
    userId: null,
    requestId: job.correlationId,
  };
  await application.transaction(context, async (unitOfWork) => {
    const marker = await unitOfWork
      .tables<DB>()
      .insertInto("jobs.processedJob")
      .values({ handlerName: handler.name, jobId: job.id, orgId: job.orgId })
      .onConflict((conflict) => conflict.doNothing())
      .returning("jobId")
      .executeTakeFirst();
    if (!marker) return;
    const envelope: JobEnvelope<unknown> = {
      id: job.id,
      name: job.name,
      version: job.version,
      organizationId: job.orgId,
      workspaceId: job.workspaceId,
      aggregateId: job.aggregateId,
      actorId: job.actorId,
      correlationId: job.correlationId,
      causationId: job.causationId,
      occurredAt: job.occurredAt,
      attempt: job.attempts,
      payload: handler.job.payload.parse(job.payload),
    };
    await handler.handle(unitOfWork, envelope);
  });
}

/** Reports the outcome, unless the lease ran out and another drain has the job now. */
async function settle(
  { maintenance }: DrainOptions,
  job: NonNullable<ClaimedJob>,
  outcome: Record<string, unknown>,
): Promise<void> {
  await maintenance
    .unscoped<DB>()
    .updateTable("jobs.job")
    .set({ claimId: null, leaseUntil: null, ...outcome })
    .where("id", "=", job.id)
    .where("claimId", "=", job.claimId)
    .execute();
}
