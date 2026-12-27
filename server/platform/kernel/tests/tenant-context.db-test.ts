import { createTestDatabase, type TestDatabase } from "@vps/test-kit";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DB } from "../../audit/public";
import { recordAudit } from "../../audit/public";
import { newUuid, openDatabase, type Database } from "../public";

const requestId = "test";
const companies = [newUuid(), newUuid()] as const;
const userId = newUuid();

let testDatabase: TestDatabase;
/** One connection for everything, like one server connection behind a transaction pooler. */
let shared: Database;

beforeAll(async () => {
  testDatabase = await createTestDatabase();
  shared = openDatabase(testDatabase.urls.app);
  for (const organizationId of companies) {
    await shared.transaction({ organizationId, userId, requestId }, (unitOfWork) =>
      recordAudit(unitOfWork, { command: "test.seed", targetIds: [], changes: {} }),
    );
  }
});
afterAll(async () => {
  await shared.close();
  await testDatabase.drop();
});

/** Asks for every row: only the database can hold the other company's back. */
const visible = (database: Database, organizationId: string | null) =>
  database.transaction({ organizationId, userId, requestId }, async (unitOfWork) => {
    const db = unitOfWork.tables<DB>();
    // Gives the other requests a chance to run in between.
    await sql`select pg_sleep(random() * 0.003)`.execute(db);
    const rows = await db.selectFrom("audit.auditEvent").select("orgId").execute();
    return rows.map(({ orgId }) => orgId);
  });

describe("ADR-005 tenant context", () => {
  it("DOM-009-A7 shows an unscoped query only the rows of the active organization", async () => {
    expect(await visible(shared, companies[0])).toEqual([companies[0]]);
    expect(await visible(shared, companies[1])).toEqual([companies[1]]);
  });

  it("shows no row at all without an organization", async () => {
    expect(await visible(shared, null)).toEqual([]);
    const outside = shared.unscoped<DB>().selectFrom("audit.auditEvent").select("id");
    expect(await outside.execute()).toEqual([]);
  });

  it("refuses to write a row for another organization", async () => {
    const [mine, theirs] = companies;
    const forged = shared.transaction(
      { organizationId: mine, userId, requestId },
      (unitOfWork) =>
        unitOfWork
          .tables<DB>()
          .insertInto("audit.auditEvent")
          .values({
            id: newUuid(),
            orgId: theirs,
            actorType: "system",
            command: "test.forged",
            targetIds: [],
            changes: "{}",
            requestId,
          })
          .execute(),
    );
    await expect(forged).rejects.toThrow(/row-level security/);
  });

  it("ADR-007 §3 never mixes two companies over one shared connection", async () => {
    const call = async (index: number) => {
      const organizationId = companies[index % 2] ?? companies[0];
      if (index % 5 === 0) {
        // A transaction that fails halfway must leave no context behind either.
        await expect(
          shared.transaction(
            { organizationId, userId, requestId },
            async (unitOfWork) => {
              await sql`select 1`.execute(unitOfWork.tables());
              throw new Error("stopped");
            },
          ),
        ).rejects.toThrow("stopped");
      }
      expect(await visible(shared, organizationId)).toEqual([organizationId]);
    };
    // Twenty at a time wait for the one connection and take it in turns.
    for (let wave = 0; wave < 5; wave += 1) {
      await Promise.all(
        Array.from({ length: 20 }, (_, index) => call(wave * 20 + index)),
      );
    }
    const { rows } = await sql<{ left: string }>`
      select coalesce(current_setting('app.org_id', true), '') as left`.execute(
      shared.unscoped(),
    );
    expect(rows).toEqual([{ left: "" }]);
  });

  it("ends a transaction that hangs, before the lease of its job runs out", async () => {
    const limit = await shared.transaction(
      { organizationId: null, userId, requestId },
      async (unitOfWork) => {
        const { rows } = await sql<{ limit: string }>`
          select current_setting('transaction_timeout') as limit`.execute(
          unitOfWork.tables(),
        );
        return rows[0]?.limit;
      },
    );
    expect(limit).toBe("30s");
  });

  it("keeps business dates as text and refuses a write in a read-only transaction", async () => {
    const context = { organizationId: companies[0], userId, requestId, readOnly: true };
    const date = await shared.transaction(context, async (unitOfWork) => {
      const { rows } = await sql<{ day: string }>`
        select date '2026-12-31' as day`.execute(unitOfWork.tables());
      return rows[0]?.day;
    });
    expect(date).toBe("2026-12-31");
    const write = shared.transaction(context, (unitOfWork) =>
      recordAudit(unitOfWork, { command: "test.write", targetIds: [], changes: {} }),
    );
    await expect(write).rejects.toThrow(/read-only transaction/);
  });
});
