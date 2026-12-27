// Global setup of `pnpm test:db`: one migrated template per set of migrations, which every
// test file clones. Runs in two worktrees at once share the server, never a database.
import { randomBytes } from "node:crypto";
import type { TestProject } from "vitest/node";
import type {} from "@vps/test-kit";
import { databaseUrls, withDatabase, type DatabaseUrls } from "../environment";
import {
  databaseExists,
  dropDatabase,
  ensureDatabase,
  ensureRoles,
  withClient,
  withClusterLock,
} from "./admin";
import { fingerprint, migrate, readMigrations } from "./migrations";

export function urlsFor(name: string, urls = databaseUrls()): DatabaseUrls {
  return {
    admin: urls.admin,
    owner: withDatabase(urls.owner, name),
    app: withDatabase(urls.app, name),
    maintenance: withDatabase(urls.maintenance, name),
  };
}

/** Returns the name of a migrated, unused database to clone from. */
export async function ensureTemplate(urls = databaseUrls()): Promise<string> {
  const migrations = readMigrations();
  const template = `vps_template_${fingerprint(migrations)}`;
  await withClusterLock(urls.admin, async (admin) => {
    await ensureRoles(admin, urls);
    if (await databaseExists(admin, template)) return;
    // Built under another name, so that an interrupted build is never taken for a template.
    const building = `${template}_building`;
    await dropDatabase(admin, building);
    const buildingUrls = urlsFor(building, urls);
    await ensureDatabase(admin, buildingUrls);
    await withClient(buildingUrls.owner, (owner) => migrate(owner, migrations));
    await admin.query(`alter database ${building} rename to ${template}`);
  });
  return template;
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const urls = databaseUrls();
  // A database that somebody else prepared: `pnpm staging:database:test`.
  const template = process.env.VPS_TEST_TEMPLATE ?? (await ensureTemplate(urls));
  const prefix = `vps_test_${randomBytes(4).toString("hex")}`;
  project.provide("testDatabase", { template, prefix, urls });
  return async () => {
    // Whatever a failed test file left behind, and only from this run.
    await withClient(urls.admin, async (admin) => {
      const { rows } = await admin.query<{ datname: string }>(
        "select datname from pg_database where starts_with(datname, $1)",
        [`${prefix}_`],
      );
      for (const { datname } of rows) await dropDatabase(admin, datname);
    });
  };
}
