// Roles and databases (ADR-005 §2): the owner migrates, the application and the maintenance
// role own nothing and cannot bypass row-level security.
import pg from "pg";
import { databaseName, type DatabaseUrls } from "../environment";

// One lock for every script that changes roles or databases in the shared container.
const clusterLock = 7_301_158;

export async function withClient<T>(
  url: string,
  work: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

export async function withClusterLock<T>(
  adminUrl: string,
  work: (admin: pg.Client) => Promise<T>,
): Promise<T> {
  return withClient(adminUrl, async (admin) => {
    await admin.query("select pg_advisory_lock($1)", [clusterLock]);
    return work(admin);
  });
}

export async function ensureRoles(admin: pg.Client, urls: DatabaseUrls): Promise<void> {
  for (const url of [urls.owner, urls.app, urls.maintenance]) {
    const { username, password } = new URL(url);
    const role = pg.escapeIdentifier(decodeURIComponent(username));
    const existing = await admin.query("select 1 from pg_roles where rolname = $1", [
      decodeURIComponent(username),
    ]);
    if (existing.rowCount === 0) await admin.query(`create role ${role}`);
    await admin.query(
      `alter role ${role} with login nosuperuser nocreatedb nocreaterole noreplication
       nobypassrls password ${pg.escapeLiteral(decodeURIComponent(password))}`,
    );
  }
}

export async function databaseExists(admin: pg.Client, name: string): Promise<boolean> {
  const found = await admin.query("select 1 from pg_database where datname = $1", [name]);
  return found.rowCount === 1;
}

/** Creates the database of `urls.owner` when it is missing. */
export async function ensureDatabase(
  admin: pg.Client,
  urls: DatabaseUrls,
): Promise<void> {
  const name = databaseName(urls.owner);
  const owner = pg.escapeIdentifier(decodeURIComponent(new URL(urls.owner).username));
  if (!(await databaseExists(admin, name))) {
    await admin.query(`create database ${pg.escapeIdentifier(name)} owner ${owner}`);
  }
  const database = new URL(urls.admin);
  database.pathname = `/${name}`;
  await withClient(database.href, async (client) => {
    // ARC-004 §2. Created here, because pg_stat_statements needs a superuser.
    for (const extension of ["pgcrypto", "citext", "btree_gist", "pg_stat_statements"]) {
      await client.query(`create extension if not exists ${extension}`);
    }
    await client.query("revoke create on schema public from public");
    await client.query(`grant create on schema public to ${owner}`);
  });
}

export async function dropDatabase(admin: pg.Client, name: string): Promise<void> {
  if (["postgres", "template0", "template1"].includes(name)) {
    throw new Error(`Refusing to drop the database "${name}".`);
  }
  await admin.query(`drop database if exists ${pg.escapeIdentifier(name)} with (force)`);
}
