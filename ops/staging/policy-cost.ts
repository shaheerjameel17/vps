// What row-level security costs (ADR-005 §3), measured inside the staging server. The product
// runs here once over the measurement database and its SQL is written down. The same SQL then
// runs there as the application's role, with the policies on and off in turn, and PostgreSQL
// itself says how long it planned and worked. So no network time is in the numbers.
import pg from "pg";
import { auth, delivery, staffing, tenancy } from "@vps/contracts";
import {
  isLoopback,
  openDatabase,
  parseConfig,
  systemClock,
} from "@vps/server-platform/kernel";
import {
  createTenants,
  seedTenants,
  setSeedPassword,
  tiers,
  type Tier,
} from "@vps/test-kit";
import { createApp } from "../../apps/api/src/app";
import { compose } from "../../apps/api/src/compose";
import { createVisitor } from "../../apps/api/tests/support/product";
import { migrate } from "../db/migrations";
import { connected, withDatabase } from "./addresses";
import { percentiles, round } from "./numbers";
import { newPassword } from "./sample";

/** Requests in one round trip. */
const runsAtOnce = 20;
type Statement = { text: string; values: unknown[] };
type Case = { name: string; statements: Statement[] };

/** Fills the database once. Returns a new password of its people each time. */
async function fill(owner: URL, tier: Tier): Promise<string> {
  const password = newPassword();
  await connected(owner, async (client) => {
    await migrate(client);
    const query = (text: string, values?: unknown[]) => client.query(text, values);
    const { rows } = await client.query<{ people: number }>(
      'select count(*)::int as people from identity."user"',
    );
    const people = rows[0]?.people ?? 0;
    const organizations = createTenants(tier);
    if (people > 0) {
      const isSameTier = people > tiers[tier].people;
      if (!isSameTier) throw new Error("The database holds another tier. Drop it first.");
      await setSeedPassword(query, organizations, password);
      return;
    }
    await seedTenants(query, tier, organizations, password);
    await client.query("vacuum analyze");
  });
  return password;
}

/** The statements that the product really sends for the two reads of ADR-005 §3. */
async function record(app: URL, tier: Tier, password: string): Promise<Case[]> {
  const base = "http://localhost:4100";
  const nowhere = "postgres://nobody:nothing@127.0.0.1:1/none";
  const url = new URL(app);
  if (!isLoopback(url.hostname)) url.searchParams.set("sslmode", "verify-full");
  const product = createApp(
    compose({
      config: parseConfig({
        VPS_ENV: "test",
        VPS_BASE_URL: base,
        DATABASE_URL: nowhere,
        DATABASE_MAINTENANCE_URL: nowhere,
        MAIL_HTTP_URL: "http://127.0.0.1:1",
        MAIL_FROM: "no-reply@vulto.example.com",
        AUTH_SECRET: newPassword().repeat(2),
        JOBS_SECRET: newPassword().repeat(2),
      }),
      logger: { info: () => undefined, error: () => undefined },
      clock: systemClock,
      open: () => openDatabase(url.href),
    }),
  );
  const running = new Set<Promise<unknown>>();
  const visitor = createVisitor(async (path, init) => {
    const response = await product.request(base + path, init, {
      background: (work) => void running.add(work),
    });
    await Promise.all(running);
    running.clear();
    return response;
  }, base);

  const [{ id: organizationId, people, records }] = createTenants(tier);
  const email = people[0]?.email ?? "";
  await visitor.auth(auth.signIn, { email, password });
  await visitor.command(tenancy.switchOrganization, { organizationId });
  visitor.organizationId = organizationId;
  const project = records.project[0]?.publicId ?? "";

  const statementsOf = async (work: () => Promise<unknown>): Promise<Statement[]> => {
    const statements: Statement[] = [];
    const { query } = pg.Client.prototype;
    pg.Client.prototype.query = function (this: pg.Client, ...input: unknown[]) {
      const [text, values] = input;
      if (
        typeof text === "string" &&
        !/^(begin|start|commit|set transaction)/i.test(text)
      ) {
        statements.push({ text, values: Array.isArray(values) ? values : [] });
      }
      return (query as (...all: unknown[]) => unknown).apply(this, input);
    } as typeof query;
    try {
      await work();
    } finally {
      pg.Client.prototype.query = query;
    }
    return statements;
  };
  return [
    {
      name: "Planner, 200 people and 12 weeks",
      statements: await statementsOf(() =>
        visitor.query(staffing.planner, { startDate: "2027-01-04", limit: 200 }),
      ),
    },
    {
      name: "Task list, 100 rows",
      statements: await statementsOf(() =>
        visitor.query(delivery.tasks, {
          publicId: project,
          category: "open",
          sort: "status",
        }),
      ),
    },
  ];
}

/** With the values inside, because several statements in one message take no parameters. */
export function inline({ text, values }: Statement): string {
  return text.replace(/\$(\d+)/g, (_whole, number: string) => {
    const value: unknown = values[Number(number) - 1];
    if (value === null || value === undefined) return "null";
    if (typeof value === "string") return pg.escapeLiteral(value);
    if (typeof value === "number" || typeof value === "boolean") return `'${value}'`;
    if (value instanceof Date) return `'${value.toISOString()}'`;
    if (Array.isArray(value)) {
      const items = value.map((item) => JSON.stringify(String(item)));
      return pg.escapeLiteral(`{${items.join(",")}}`);
    }
    return pg.escapeLiteral(JSON.stringify(value));
  });
}

const isSetting = ({ text }: Statement) => /^\s*select\s+set_config\(/i.test(text);

type Plan = { "Planning Time": number; "Execution Time": number };

/** Milliseconds inside the database, for one request. */
type Time = { planning: number; execution: number };

/** Some equal requests, one after the other. */
async function time(
  client: pg.Client,
  { statements }: Case,
  runs: number,
): Promise<Time[]> {
  const request = statements
    .map((statement) =>
      isSetting(statement)
        ? inline(statement)
        : `explain (analyze, timing off, summary on, format json) ${inline(statement)}`,
    )
    .join(";\n");
  const all = Array(runs).fill(`begin read only;\n${request};\ncommit`).join(";\n");
  const results = (await client.query(all)) as unknown as pg.QueryResult<
    Record<string, unknown>
  >[];
  const plans = results
    .flatMap(({ command, rows }) => (command === "EXPLAIN" ? rows : []))
    .map((row) => (row["QUERY PLAN"] as [Plan])[0]);
  const each = plans.length / runs;
  return Array.from({ length: runs }, (_, run) => {
    const own = plans.slice(run * each, (run + 1) * each);
    const sum = (key: keyof Plan) => own.reduce((total, plan) => total + plan[key], 0);
    return { planning: sum("Planning Time"), execution: sum("Execution Time") };
  });
}

/** Both together, and the middle of each part, which says where a difference comes from. */
function summary(times: readonly Time[]) {
  const middle = (key: keyof Time) => percentiles(times.map((entry) => entry[key])).p50;
  return {
    ...percentiles(times.map(({ planning, execution }) => planning + execution)),
    planning: middle("planning"),
    execution: middle("execution"),
  };
}

async function setPolicies(owner: pg.Client, areOn: boolean): Promise<void> {
  const { rows } = await owner.query<{ name: string }>(
    "select distinct polrelid::regclass::text as name from pg_policy order by 1",
  );
  const change = areOn ? "enable" : "disable";
  // One message, so that a server far away sees one short change.
  await owner.query(
    rows
      .map(({ name }) => `alter table ${name} ${change} row level security`)
      .join(";\n"),
  );
}

export type PolicyCost = {
  name: string;
  statements: number;
  on: ReturnType<typeof summary>;
  off: ReturnType<typeof summary>;
  /** In percent of the time without policies. */
  cost: { p50: number; p95: number };
};

export async function measurePolicies(
  owner: URL,
  app: URL,
  tier: Tier,
  rounds: number,
): Promise<PolicyCost[]> {
  const password = await fill(owner, tier);
  const cases = await record(app, tier, password);
  return connected(owner, async (administrator) => {
    const times = cases.map(() => ({ on: [] as Time[], off: [] as Time[] }));
    try {
      await connected(app, async (client) => {
        for (let block = 0; block < rounds; block += 1) {
          // On, off, off, on: so a server that gets slower or faster favours neither.
          for (const areOn of block % 2 ? [false, true] : [true, false]) {
            await setPolicies(administrator, areOn);
            for (const [index, reads] of cases.entries()) {
              // The first ones after a change read the catalogue again.
              await time(client, reads, 2);
              const measured = await time(client, reads, runsAtOnce);
              times[index]?.[areOn ? "on" : "off"].push(...measured);
            }
          }
        }
      });
    } finally {
      await setPolicies(administrator, true);
    }
    return cases.map(({ name, statements }, index) => {
      const [on, off] = [
        summary(times[index]?.on ?? []),
        summary(times[index]?.off ?? []),
      ];
      const cost = (key: "p50" | "p95") => round((on[key] / off[key] - 1) * 100);
      const count = statements.filter((statement) => !isSetting(statement)).length;
      return {
        name,
        statements: count,
        on,
        off,
        cost: { p50: cost("p50"), p95: cost("p95") },
      };
    });
  });
}

/** Only ever the measurement database, by its own name. */
export async function dropMeasurements(owner: URL, name: string): Promise<void> {
  if (!/^vps_perf\w*$/.test(name)) throw new Error("That is no measurement database.");
  await connected(withDatabase(owner, "vps"), (client) =>
    client.query(`drop database if exists ${pg.escapeIdentifier(name)}`),
  );
}
