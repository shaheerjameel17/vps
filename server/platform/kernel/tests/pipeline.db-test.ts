import { defineCommand, defineQuery, reference, type Role } from "@vps/contracts";
import { createTestDatabase, type TestDatabase } from "@vps/test-kit";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { auditStatement, recordAudit } from "../../audit/public";
import { enqueue } from "../../jobs/public";
import {
  AppError,
  createAttemptCounter,
  executeCommand,
  executeQuery,
  handleCommand,
  handleQuery,
  newUuid,
  openDatabase,
  systemClock,
  type PipelinePorts,
  type RegisteredCommand,
} from "../public";

const organizationId = newUuid();
const session = { id: "s", userId: newUuid(), activeOrganizationId: organizationId };
const job = { name: "test.effect", version: 1, payload: z.strictObject({}) };
const base = {
  summary: "A change made up for this test",
  input: z.strictObject({ personId: reference("person"), note: z.string().optional() }),
  result: z.strictObject({ run: z.int() }),
  errors: [],
  invalidates: [],
  optimistic: false,
} as const;

let runs = 0;
const work = vi.fn(async () => undefined as unknown);
const inOrganization = handleCommand(
  defineCommand({
    ...base,
    name: "test.change",
    scope: "organization",
    access: "tenancy.members.manage",
  }),
  async ({ unitOfWork }, input) => {
    runs += 1;
    await enqueue(unitOfWork, job, { aggregateId: input.personId, payload: {} });
    await work();
    return { result: { run: runs }, audit: { targetIds: [input.personId], changes: {} } };
  },
);
const forPerson = handleCommand(
  defineCommand({ ...base, name: "test.join", scope: "user", access: "signed-in" }),
  async ({ unitOfWork }) => {
    runs += 1;
    await unitOfWork.enterOrganization(organizationId);
    return { result: { run: runs }, audit: { targetIds: [], changes: {} } };
  },
);

let membershipRoles: Role[] | null = ["owner"];
const ports: PipelinePorts = {
  loadMembership: async () =>
    membershipRoles && {
      organizationId,
      personId: newUuid(),
      roles: membershipRoles,
      version: 3,
    },
  holds: ({ membership }) => membership?.roles.includes("owner") ?? false,
  auditStatement,
};
const countAttempt = createAttemptCounter("a-secret-of-this-test");

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.drop());
beforeEach(() => {
  runs = 0;
  membershipRoles = ["owner"];
  work.mockReset();
});

const input = { personId: newUuid() };
const newKey = () => newUuid();

/** Every call has a connection of its own, like two requests in two isolates. */
async function run(
  command: RegisteredCommand,
  request: Partial<Parameters<typeof executeCommand>[2]> = {},
) {
  const database = openDatabase(testDatabase.urls.app);
  try {
    return await executeCommand(
      { database, clock: systemClock, ports, countAttempt },
      command,
      {
        session,
        claimedOrganizationId: organizationId,
        requestId: "test",
        idempotencyKey: newKey(),
        input,
        ...request,
      },
    );
  } finally {
    await database.close();
  }
}

const countRows = async () => {
  const [row] = await testDatabase.query<{ audits: number; jobs: number; keys: number }>(
    "admin",
    `select (select count(*)::int from audit.audit_event) as audits,
            (select count(*)::int from jobs.job) as jobs,
            (select count(*)::int from kernel.idempotency_key) as keys`,
  );
  return row;
};
const codeOf = (promise: Promise<unknown>) =>
  promise.then(
    () => "no error",
    (error: unknown) => (error instanceof AppError ? error.code : String(error)),
  );

describe("I-CMD-1 one key, one effect", () => {
  it("runs once when the same request arrives many times at the same moment", async () => {
    const before = await countRows();
    work.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 40)));
    const idempotencyKey = newKey();
    const answers = await Promise.all(
      Array.from({ length: 12 }, () => run(inOrganization, { idempotencyKey })),
    );
    expect(runs).toBe(1);
    for (const { response } of answers) {
      expect(response).toEqual({
        result: { run: 1 },
        versions: {},
        warnings: [],
        invalidates: [],
      });
    }
    expect(answers.filter(({ hasQueuedJobs }) => hasQueuedJobs)).toHaveLength(1);
    const after = await countRows();
    expect(after).toEqual({
      audits: Number(before?.audits) + 1,
      jobs: Number(before?.jobs) + 1,
      keys: Number(before?.keys) + 1,
    });
  });

  it("refuses the key for another payload or another command", async () => {
    const idempotencyKey = newKey();
    await run(inOrganization, { idempotencyKey });
    const changed = { ...input, note: "different" };
    expect(await codeOf(run(inOrganization, { idempotencyKey, input: changed }))).toBe(
      "IDEMPOTENCY_CONFLICT",
    );
    expect(runs).toBe(1);
  });

  it("keys a command without an organization per person", async () => {
    const idempotencyKey = newKey();
    const other = { ...session, userId: newUuid() };
    await run(forPerson, { idempotencyKey });
    await run(forPerson, { idempotencyKey });
    expect(runs).toBe(1);
    await run(forPerson, { idempotencyKey, session: other });
    expect(runs).toBe(2);
  });

  it("lets a waiting twin run when the first request fails", async () => {
    const idempotencyKey = newKey();
    work.mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      throw new AppError("LAST_OWNER");
    });
    const codes = await Promise.all(
      [0, 1].map(() => codeOf(run(inOrganization, { idempotencyKey }))),
    );
    expect(codes.sort()).toEqual(["LAST_OWNER", "no error"]);
  });
});

describe("ARC-003 §4 pipeline", () => {
  it("leaves no audit, job or idempotency row when the handler fails", async () => {
    const before = await countRows();
    work.mockRejectedValueOnce(new Error("broken"));
    await expect(run(inOrganization)).rejects.toThrow("broken");
    expect(runs).toBe(1);
    expect(await countRows()).toEqual(before);
  });

  it("writes who did what, to what, and for which request", async () => {
    const requestId = newUuid();
    await run(inOrganization, { requestId });
    const rows = await testDatabase.query(
      "admin",
      `select org_id, actor_type, actor_id, command, target_ids, changes
       from audit.audit_event where request_id = $1`,
      [requestId],
    );
    expect(rows).toEqual([
      {
        org_id: organizationId,
        actor_type: "user",
        actor_id: session.userId,
        command: "test.change",
        target_ids: [input.personId],
        changes: {},
      },
    ]);
  });

  it.each([
    ["UNAUTHENTICATED", { session: null }],
    ["ORGANIZATION_MISMATCH", { claimedOrganizationId: null }],
    ["ORGANIZATION_MISMATCH", { claimedOrganizationId: newUuid() }],
    ["ORGANIZATION_MISMATCH", { session: { ...session, activeOrganizationId: null } }],
    ["VALIDATION_FAILED", { idempotencyKey: null }],
    ["VALIDATION_FAILED", { input: { ...input, org_id: organizationId } }],
    ["VALIDATION_FAILED", { input: null }],
  ])("answers %s before the handler runs", async (code, request) => {
    expect(await codeOf(run(inOrganization, request))).toBe(code);
    expect(runs).toBe(0);
  });

  it("I-ID-4 reads the membership on every request", async () => {
    membershipRoles = ["member"];
    expect(await codeOf(run(inOrganization))).toBe("FORBIDDEN");
    membershipRoles = null;
    expect(await codeOf(run(inOrganization))).toBe("ACCESS_ENDED");
    expect(runs).toBe(0);
  });

  it("gives a query no way to write", async () => {
    const query = handleQuery(
      defineQuery({
        key: "me",
        path: "/v1/test",
        summary: "A query that tries to write",
        scope: "organization",
        access: "member",
        input: z.strictObject({}),
        result: z.strictObject({}),
      }),
      async ({ unitOfWork }) => {
        await recordAudit(unitOfWork, { command: "test.x", targetIds: [], changes: {} });
        return {};
      },
    );
    const database = openDatabase(testDatabase.urls.app);
    const attempt = executeQuery({ database, clock: systemClock, ports }, query, {
      session,
      claimedOrganizationId: organizationId,
      requestId: "test",
      input: {},
    });
    await expect(attempt).rejects.toThrow(/read-only transaction/);
    await database.close();
  });
});
