// PLT-169: what the daily clean-up deletes, and what the role that runs it can delete at all.
import { headers, people } from "@vps/contracts";
import {
  cleanUp,
  newUuid,
  openDatabase,
  oldKernelRows,
} from "@vps/server-platform/kernel";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startProduct, type Product, type Visitor } from "./support/product";

let product: Product;
let owner: Visitor;
beforeAll(async () => {
  product = await startProduct();
  owner = await product.owner("owner@example.com");
});
afterAll(() => product.stop());

const admin = (text: string, values?: unknown[]) =>
  product.database.query<{ id: string }>("admin", text, values);
const maintenance = (text: string) =>
  product.database.query<{ id: string }>("maintenance", text);

const tables = [
  "kernel.idempotency_key",
  "kernel.rate_limit",
  "jobs.job",
  "jobs.processed_job",
  "identity.auth_session",
  "identity.auth_verification",
  "identity.auth_rate_limit",
  "audit.audit_event",
] as const;
/** The rows of this test by name: "old", "young" or what else sets them apart. */
const left = async () =>
  Object.fromEntries(
    await Promise.all(
      tables.map(async (table) => {
        const rows = await admin(
          `select label as id from marked left join lateral (
             select to_jsonb(row) as content from ${table} as row
             where to_jsonb(row)::text like '%' || marked.id || '%' limit 1
           ) as found on true
           where marked.name = '${table}' and content is not null order by label`,
        );
        return [table, rows.map(({ id }) => id)] as const;
      }),
    ),
  );

beforeEach(async () => {
  await admin("drop table if exists public.marked");
  await admin("create table public.marked (name text, label text, id text)");
  const [user] = await admin("select id from identity.auth_user limit 1");
  /** Inserts a row that is this old, and remembers it. */
  const add = async (
    table: (typeof tables)[number],
    label: string,
    insert: (id: string) => string,
  ) => {
    const id = newUuid();
    await admin(insert(id));
    await admin("insert into public.marked values ($1, $2, $3)", [table, label, id]);
    return id;
  };
  const key = (age: string) => (id: string) => `
    insert into kernel.idempotency_key (id, org_id, user_id, key, command, payload_hash, created_at)
    values ('${id}', '${owner.organizationId}', '${id}', '${id}', 'test.x', 'x', now() - interval '${age}')`;
  await add("kernel.idempotency_key", "8 days", key("8 days"));
  await add("kernel.idempotency_key", "6 days", key("6 days"));

  const counter = (end: string) => (id: string) =>
    `insert into kernel.rate_limit values ('test:${id}', 1, now() + interval '${end}')`;
  await add("kernel.rate_limit", "ended", counter("-1 second"));
  await add("kernel.rate_limit", "running", counter("5 minutes"));

  const job = (status: string, age: string) => (id: string) => `
    insert into jobs.job (id, name, version, aggregate_id, correlation_id, payload, status,
      occurred_at, finished_at)
    values ('${id}', 'test.x', 1, '${id}', 'x', '{}', '${status}', now() - interval '${age}',
      ${status === "pending" ? "null" : `now() - interval '${age}'`})`;
  for (const [status, age] of [
    ["done", "31 days"],
    ["done", "29 days"],
    ["dead", "400 days"],
    ["pending", "400 days"],
  ] as const) {
    const id = await add("jobs.job", `${status} ${age}`, job(status, age));
    if (status === "pending") continue;
    await admin(
      "insert into jobs.processed_job (handler_name, job_id) values ('test.x', $1)",
      [id],
    );
    await admin("insert into public.marked values ('jobs.processed_job', $1, $2)", [
      `${status} ${age}`,
      id,
    ]);
  }

  const session = (end: string) => (id: string) => `
    insert into identity.auth_session (id, user_id, token, expires_at)
    values ('${id}', '${user?.id}', '${id}', now() + interval '${end}')`;
  await add("identity.auth_session", "expired", session("-1 second"));
  await add("identity.auth_session", "valid", session("1 hour"));

  const verification = (end: string) => (id: string) => `
    insert into identity.auth_verification (id, identifier, value, expires_at)
    values ('${id}', '${id}', 'x', now() + interval '${end}')`;
  await add("identity.auth_verification", "expired", verification("-1 second"));
  await add("identity.auth_verification", "valid", verification("30 minutes"));

  const network = (age: string) => (id: string) => `
    insert into identity.auth_rate_limit
    values ('${id}', '${id}', 1, extract(epoch from now() - interval '${age}') * 1000)`;
  await add("identity.auth_rate_limit", "2 days", network("2 days"));
  await add("identity.auth_rate_limit", "1 hour", network("1 hour"));

  await add(
    "audit.audit_event",
    "years",
    (id) => `
    insert into audit.audit_event
      (id, org_id, actor_type, command, target_ids, changes, request_id, occurred_at)
    values ('${id}', '${owner.organizationId}', 'system', 'test.x', '{}', '{}', 'x',
      now() - interval '9 years')`,
  );
});

const kept = {
  "kernel.idempotency_key": ["6 days"],
  "kernel.rate_limit": ["running"],
  "jobs.job": ["dead 400 days", "done 29 days", "pending 400 days"],
  "jobs.processed_job": ["dead 400 days", "done 29 days"],
  "identity.auth_session": ["valid"],
  "identity.auth_verification": ["valid"],
  "identity.auth_rate_limit": ["1 hour"],
  "audit.audit_event": ["years"],
};

describe("PLT-169 the daily clean-up", () => {
  it("deletes what is old, and keeps newer rows, dead jobs and the audit", async () => {
    const before = await left();
    expect(before["jobs.job"]).toHaveLength(4);
    for (const [table, rows] of Object.entries(kept)) {
      if (table !== "audit.audit_event") {
        expect(before[table]?.length, table).toBeGreaterThan(rows.length);
      }
    }
    product.lines.length = 0;
    await product.dependencies.cleanUp();
    expect(await left()).toEqual(kept);
    expect(product.lines.map(({ event, table }) => [event, table])).toEqual(
      tables
        .filter((table) => !["jobs.processed_job", "audit.audit_event"].includes(table))
        .map((table) => ["clean-up.done", table]),
    );
    // Whoever is signed in stays so.
    await owner.query(people.roles, {});
  });

  it("works through many rows in small batches", async () => {
    await admin(
      `insert into kernel.rate_limit
       select 'many:' || n, 1, now() - interval '1 hour' from generate_series(1, 25) as n`,
    );
    const database = openDatabase(product.database.urls.maintenance);
    const lines: unknown[] = [];
    const logger = {
      info: (line: unknown) => void lines.push(line),
      error: () => undefined,
    };
    await cleanUp({ maintenance: database, oldRows: oldKernelRows, logger, size: 10 });
    expect(database.statementCount).toBeGreaterThanOrEqual(4);
    await database.close();
    expect(
      await admin("select key as id from kernel.rate_limit where key like 'many:%'"),
    ).toEqual([]);
  });

  it("I-CMD-1 a repeated command inside the period still gets its first answer", async () => {
    const roleId = newUuid();
    const idempotencyKey = newUuid();
    const create = () =>
      owner.send("/v1/commands/people.createRole", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [headers.idempotencyKey]: idempotencyKey,
          [headers.organization]: owner.organizationId ?? "",
        },
        body: JSON.stringify({ roleId, name: "Repeated" }),
      });
    const first = await create();
    expect(first.status).toBe(200);
    const age = (interval: string) =>
      admin(
        "update kernel.idempotency_key set created_at = now() - $2::interval where key = $1",
        [idempotencyKey, interval],
      );
    await age("6 days 23 hours");
    await product.dependencies.cleanUp();
    const second = await create();
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual(await first.json());
    // Afterwards it is a new command, which meets the role that is there.
    await age("7 days 1 hour");
    await product.dependencies.cleanUp();
    expect((await create()).status).toBe(400);
  });
});

describe("PLT-169 the maintenance role, with SQL written by hand", () => {
  it("deletes no young row, also inside an organization it has chosen", async () => {
    const [user] = await admin(
      "select user_id as id from kernel.idempotency_key where command <> 'test.x' limit 1",
    );
    for (const table of tables.filter((name) => name !== "audit.audit_event")) {
      await maintenance(
        `select set_config('app.org_id', '${owner.organizationId}', false),
           set_config('app.user_id', '${user?.id}', false); delete from ${table}`,
      ).catch((error: { code?: string }) => {
        // The reference from a mark that has to stay.
        expect([table, error.code]).toEqual(["jobs.job", "23503"]);
      });
    }
    const now = await left();
    for (const [table, rows] of Object.entries(kept)) {
      expect(now[table], table).toEqual(expect.arrayContaining(rows));
    }
    const [real] = await admin(
      "select count(*)::int as id from kernel.idempotency_key where command <> 'test.x'",
    );
    expect(Number(real?.id)).toBeGreaterThan(0);
  });

  it("cannot make a job old, or bring a dead one back to delete it", async () => {
    await maintenance("update jobs.job set status = 'done', finished_at = now()");
    expect((await left())["jobs.job"]).toContain("dead 400 days");
    const [dead] = await admin(
      "select count(*)::int as id from jobs.job where status = 'dead'",
    );
    expect(Number(dead?.id)).toBeGreaterThan(0);
    await admin(
      `insert into jobs.job (id, name, version, aggregate_id, correlation_id, payload)
       values (gen_random_uuid(), 'test.y', 1, gen_random_uuid(), 'x', '{}')`,
    );
    await expect(
      maintenance(
        "update jobs.job set status = 'done', finished_at = '2020-01-01' where name = 'test.y'",
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it.each([
    "delete from audit.audit_event",
    "truncate jobs.job cascade",
    "update kernel.idempotency_key set created_at = '2020-01-01'",
    "update kernel.rate_limit set ends_at = '2020-01-01'",
    "update identity.auth_session set expires_at = '2020-01-01'",
    "select token from identity.auth_session",
    "select response from kernel.idempotency_key",
    "select email from identity.auth_user",
    "alter policy cleaning on kernel.rate_limit using (true)",
  ])("may not: %s", async (text) => {
    await expect(maintenance(text)).rejects.toMatchObject({ code: "42501" });
  });

  it("gave the application no new right to delete", async () => {
    const rows = await admin(
      `select table_schema || '.' || table_name as id from information_schema.role_table_grants
       where grantee = 'vps_app' and privilege_type = 'DELETE' order by 1`,
    );
    expect(rows.map(({ id }) => id)).toEqual([
      "identity.auth_passkey",
      "identity.auth_rate_limit",
      "identity.auth_session",
      "identity.auth_two_factor",
      "identity.auth_verification",
    ]);
  });
});
