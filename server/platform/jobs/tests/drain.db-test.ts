import { createTestDatabase, type TestDatabase } from "@vps/test-kit";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { recordAudit } from "../../audit/public";
import { newUuid, openDatabase, type LogEntry } from "../../kernel/public";
import { leaseSeconds, maxAttempts, retryDelaySeconds } from "../internal/drain";
import { drainJobs, enqueue, handleJob, type JobHandler } from "../public";

const organizationId = newUuid();
const other = newUuid();
const job = { name: "test.work", version: 1, payload: z.strictObject({ item: z.int() }) };
const lines: LogEntry[] = [];
const logger = {
  info: (entry: LogEntry) => void lines.push(entry),
  error: (entry: LogEntry) => void lines.push(entry),
};
const effect = vi.fn<(item: number) => Promise<unknown>>();
/** Its lasting effect is one audit row, in the transaction that the drain opens. */
const handler = handleJob(
  "test.worker",
  job,
  async (unitOfWork, { payload, aggregateId }) => {
    await recordAudit(unitOfWork, {
      command: "test.effect",
      targetIds: [aggregateId],
      changes: {},
    });
    await effect(payload.item);
  },
);

let database: TestDatabase;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.drop());
beforeEach(async () => {
  effect.mockReset();
  lines.length = 0;
  await database.query(
    "admin",
    "truncate jobs.job, jobs.processed_job, audit.audit_event",
  );
});

async function queue(count: number, options: { runAt?: Date; org?: string | null } = {}) {
  const app = openDatabase(database.urls.app);
  const org = options.org === undefined ? organizationId : options.org;
  await app.transaction(
    { organizationId: org, userId: null, requestId: "test" },
    async (unitOfWork) => {
      for (let item = 0; item < count; item += 1) {
        const { runAt } = options;
        await enqueue(unitOfWork, job, {
          aggregateId: newUuid(),
          payload: { item },
          ...(runAt ? { runAt } : {}),
        });
      }
    },
  );
  await app.close();
}

async function drain(handlers: JobHandler[] = [handler], limit = 1000) {
  const maintenance = openDatabase(database.urls.maintenance);
  const application = openDatabase(database.urls.app);
  try {
    return await drainJobs({ maintenance, application, handlers, logger, limit });
  } finally {
    await Promise.all([maintenance.close(), application.close()]);
  }
}

const jobs = () =>
  database.query<{ status: string; attempts: number; last_error: string | null }>(
    "admin",
    "select status, attempts, last_error from jobs.job",
  );
const effects = async () =>
  (await database.query("admin", "select 1 from audit.audit_event")).length;
const makeDue = () => database.query("admin", "update jobs.job set run_at = now()");

describe("ADR-009 jobs", () => {
  it("gives every job one effect when several drains run together", async () => {
    await queue(60);
    effect.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 2)));
    const counts = await Promise.all([drain(), drain(), drain()]);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(60);
    expect(counts.filter((count) => count > 0).length).toBeGreaterThan(1);
    expect(await effects()).toBe(60);
    expect(new Set((await jobs()).map(({ status }) => status))).toEqual(
      new Set(["done"]),
    );
  });

  it("recovers a job whose drain crashed, after its lease", async () => {
    await queue(1);
    // A drain that claimed the job and then vanished.
    await database.query(
      "admin",
      `update jobs.job set status = 'running', attempts = 1, claim_id = $1,
         lease_until = now() + make_interval(secs => ${leaseSeconds})`,
      [newUuid()],
    );
    expect(await drain()).toBe(0);
    await database.query(
      "admin",
      "update jobs.job set lease_until = now() - interval '1 s'",
    );
    expect(await drain()).toBe(1);
    expect(await effects()).toBe(1);
    expect(await jobs()).toEqual([{ status: "done", attempts: 2, last_error: null }]);
  });

  it("does not repeat the effect when the crash came after the handler", async () => {
    await queue(1);
    await drain();
    await database.query(
      "admin",
      `update jobs.job set status = 'running', claim_id = $1, finished_at = null,
         lease_until = now() - interval '1 s'`,
      [newUuid()],
    );
    expect(await drain()).toBe(1);
    expect(await effects()).toBe(1);
    expect(await jobs()).toMatchObject([{ status: "done" }]);
  });

  it("ignores a slow drain that reports after another one took over", async () => {
    await queue(1);
    let release: (value?: unknown) => void = () => undefined;
    effect.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const slow = drain();
    await vi.waitFor(() => expect(effect).toHaveBeenCalledTimes(1));
    await database.query(
      "admin",
      "update jobs.job set lease_until = now() - interval '1 s'",
    );
    // The successor waits on the marker of the slow one, then finds the work done.
    const successor = drain();
    try {
      await vi.waitFor(
        async () => expect(await jobs()).toMatchObject([{ attempts: 2 }]),
        {
          timeout: 5000,
        },
      );
    } finally {
      release();
      await Promise.all([slow, successor]);
    }
    expect(await effects()).toBe(1);
    expect(await jobs()).toMatchObject([{ status: "done", attempts: 2 }]);
  });

  it("retries later and later, then buries the job with an error in the log", async () => {
    await queue(1);
    effect.mockRejectedValue(new Error("kim@example.com is not reachable"));
    await drain();
    expect(await jobs()).toMatchObject([{ status: "pending", attempts: 1 }]);
    expect(await drain()).toBe(0);
    for (let attempt = 2; attempt <= maxAttempts; attempt += 1) {
      await makeDue();
      await drain();
    }
    const [dead] = await jobs();
    expect(dead).toMatchObject({ status: "dead", attempts: maxAttempts });
    expect(await effects()).toBe(0);
    expect(lines.at(-1)).toMatchObject({ event: "job.dead", job: "test.work" });
    expect(JSON.stringify([dead, lines])).not.toContain("kim@example.com");
    expect([1, 2, 3, 10].map(retryDelaySeconds)).toEqual([5, 10, 20, 2560]);
  });

  it("runs a handler inside the organization of its job only", async () => {
    await queue(1, { org: organizationId });
    await queue(1, { org: other });
    await queue(1, { org: null });
    const seen: (string | null)[] = [];
    const reader = handleJob("test.reader", job, async (unitOfWork) => {
      seen.push(unitOfWork.hasOrganization ? unitOfWork.organizationId : null);
    });
    await drain([reader]);
    expect(seen).toEqual([organizationId, other, null]);
  });

  it("waits for the time a job is planned for", async () => {
    await queue(1, { runAt: new Date(Date.now() + 60_000) });
    expect(await drain()).toBe(0);
    await makeDue();
    expect(await drain()).toBe(1);
  });

  it("keeps a job that nobody handles instead of losing it", async () => {
    await queue(1);
    await drain([]);
    expect(await jobs()).toMatchObject([{ status: "pending", attempts: 1 }]);
  });
});
