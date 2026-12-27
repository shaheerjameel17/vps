import { randomBytes } from "node:crypto";
import pg from "pg";
import { inject } from "vitest";
import { seedTenants, type SeedOrganization } from "./seed";

export type TestDatabaseUrls = {
  admin: string;
  owner: string;
  app: string;
  maintenance: string;
};

declare module "vitest" {
  export interface ProvidedContext {
    /** Set by ops/db/test-template.ts, the global setup of `pnpm test:db`. */
    testDatabase: { template: string; prefix: string; urls: TestDatabaseUrls };
  }
}

export type TestDatabase = {
  name: string;
  urls: TestDatabaseUrls;
  /** Runs SQL as a role, outside the application's own code. */
  query: <Row extends pg.QueryResultRow>(
    role: keyof TestDatabaseUrls,
    text: string,
    values?: unknown[],
  ) => Promise<Row[]>;
  /** Two companies of the S tier, side by side (DOM-009 §6). */
  seedTenants: () => Promise<[SeedOrganization, SeedOrganization]>;
  drop: () => Promise<void>;
};

/**
 * Clones the migrated template (ENG-002 §1: real PostgreSQL, no database mocks). Every test
 * file takes its own clone, so files and worktrees run side by side.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const { template, prefix, urls } = inject("testDatabase");
  const name = `${prefix}_${randomBytes(4).toString("hex")}`;
  const owner = decodeURIComponent(new URL(urls.owner).username);
  await run(
    urls.admin,
    `create database ${pg.escapeIdentifier(name)} template ${pg.escapeIdentifier(template)} owner ${pg.escapeIdentifier(owner)}`,
  );
  const cloneUrls = Object.fromEntries(
    Object.entries(urls).map(([role, url]) => {
      const clone = new URL(url);
      clone.pathname = `/${name}`;
      return [role, clone.href];
    }),
  ) as TestDatabaseUrls;
  return {
    name,
    urls: cloneUrls,
    query: (role, text, values) => run(cloneUrls[role], text, values),
    seedTenants: () =>
      connected(cloneUrls.owner, (client) =>
        seedTenants((text, values) => client.query(text, values), "S"),
      ),
    drop: async () => {
      await run(
        urls.admin,
        `drop database if exists ${pg.escapeIdentifier(name)} with (force)`,
      );
    },
  };
}

async function connected<Result>(
  url: string,
  work: (client: pg.Client) => Promise<Result>,
): Promise<Result> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

const run = <Row extends pg.QueryResultRow>(
  url: string,
  text: string,
  values?: unknown[],
): Promise<Row[]> =>
  connected(url, async (client) => (await client.query<Row>(text, values)).rows);
