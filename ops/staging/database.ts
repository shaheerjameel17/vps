// pnpm staging:database: prepares the staging database, by hand (PLT-174). It makes what is
// missing and changes nothing else, so it may run again. It never drops anything.
//
// The four addresses come from the environment (ops/staging/addresses.ts). The admin role
// needs CREATEROLE and CREATEDB, and does not have to be a superuser.
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import pg from "pg";
import { migrate, readMigrations } from "../db/migrations";
import { main } from "../run";
import { connected, readAddress, withDatabase } from "./addresses";
import { guardOutput, stagingEnvironment } from "./settings";

/** ARC-004 §2. The provider switches pg_stat_statements on, and nothing here needs it. */
const extensions = ["pgcrypto", "citext", "btree_gist"];
export const roles = {
  owner: "vps_owner",
  app: "vps_app",
  maintenance: "vps_maintenance",
};

export type Addresses = Record<"admin" | "owner" | "app" | "maintenance", URL>;

/**
 * What PostgreSQL keeps instead of a password (RFC 5802). Made here, so that the password is
 * never part of a statement, which a provider may log or show.
 */
export function scramVerifier(password: string, salt = randomBytes(16)): string {
  const rounds = 4096;
  const salted = pbkdf2Sync(password.normalize("NFKC"), salt, rounds, 32, "sha256");
  const keyed = (text: string) => createHmac("sha256", salted).update(text).digest();
  const storedKey = createHash("sha256").update(keyed("Client Key")).digest("base64");
  const serverKey = keyed("Server Key").toString("base64");
  return `SCRAM-SHA-256$${rounds}:${salt.toString("base64")}$${storedKey}:${serverKey}`;
}

/** A new role can do nothing but sign in. An older one keeps its rights, which `check` reads. */
async function ensureRole(admin: pg.Client, name: string, address: URL): Promise<void> {
  const role = pg.escapeIdentifier(name);
  const verifier = scramVerifier(decodeURIComponent(address.password));
  const found = await admin.query("select from pg_roles where rolname = $1", [name]);
  if (found.rowCount === 0) await admin.query(`create role ${role}`);
  await admin.query(`alter role ${role} login password ${pg.escapeLiteral(verifier)}`);
}

async function ensureDatabase(admin: pg.Client, name: string): Promise<void> {
  const { rows } = await admin.query<{ owner: string }>(
    "select pg_get_userbyid(datdba) as owner from pg_database where datname = $1",
    [name],
  );
  // Only a member of a role may give it something.
  await admin.query(`grant ${roles.owner} to current_user`);
  if (!rows[0]) {
    await admin.query(
      `create database ${pg.escapeIdentifier(name)} owner ${roles.owner}`,
    );
  } else if (rows[0].owner !== roles.owner) {
    throw new Error(
      `The database "${name}" is there already and does not belong to ${roles.owner}. Name one of its own in all four addresses, for example "vps".`,
    );
  }
}

/** Reads the result back, because an older role or table may differ from what is made here. */
async function check(addresses: Omit<Addresses, "admin">): Promise<void> {
  const problems: string[] = [];
  await connected(addresses.owner, async (owner) => {
    const names = Object.values(roles);
    const expectNone = async (problem: string, text: string, values: unknown[] = []) => {
      const { rows } = await owner.query<{ name: string }>(text, values);
      if (rows.length > 0)
        problems.push(`${problem}: ${rows.map((r) => r.name).join(", ")}`);
    };
    await expectNone(
      "Roles with more rights than signing in",
      `select rolname as name from pg_roles where rolname = any($1) and (rolsuper or
         rolbypassrls or rolcreaterole or rolcreatedb or rolreplication or not rolcanlogin)`,
      [names],
    );
    await expectNone(
      "Roles that belong to another role",
      `select member::regrole::text as name from pg_auth_members
       where member::regrole::text = any($1)`,
      [names],
    );
    await expectNone(
      "Tables that do not belong to the owner role",
      `select c.oid::regclass::text as name from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname in (select distinct module from public.schema_migration)
         and c.relkind in ('r', 'p', 'v') and pg_get_userbyid(c.relowner) <> $1`,
      [roles.owner],
    );
    await expectNone(
      "Tables of organizations without forced row-level security",
      `select c.oid::regclass::text as name from pg_class c
       where c.relkind in ('r', 'p') and not (c.relrowsecurity and c.relforcerowsecurity)
         and exists (select from pg_attribute
           where attrelid = c.oid and attname = 'org_id' and not attisdropped)`,
    );
    await expectNone(
      "Missing extensions",
      `select name from unnest($1::text[]) as name
       where name not in (select extname from pg_extension)`,
      [extensions],
    );
  });
  for (const [key, name] of [
    ["app", roles.app],
    ["maintenance", roles.maintenance],
  ] as const) {
    const { rows } = await connected(addresses[key], (client) =>
      client.query<{ name: string; mayCreate: boolean }>(
        `select current_user::text as name,
           has_database_privilege(current_database(), 'create')
             or has_schema_privilege('public', 'create') as "mayCreate"`,
      ),
    );
    if (rows[0]?.name !== name) problems.push(`Another role than ${name} signs in`);
    if (rows[0]?.mayCreate) problems.push(`${name} may create tables or schemas`);
  }
  if (problems.length > 0) {
    throw new Error(`The database is not right yet.\n- ${problems.join("\n- ")}`);
  }
}

async function confirm(host: string): Promise<void> {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question(
    "This prepares the staging database. Type the host name of its address to go on: ",
  );
  terminal.close();
  if (answer.trim() !== host)
    throw new Error("That is another name. Nothing was changed.");
}

/** Makes the database if it is missing, with what only the administrator may add to it. */
async function makeDatabase(administrator: URL, name: string): Promise<void> {
  await connected(administrator, (admin) => ensureDatabase(admin, name));
  await connected(withDatabase(administrator, name), async (admin) => {
    for (const extension of extensions) {
      await admin.query(`create extension if not exists ${extension}`);
    }
    await admin.query("revoke create on schema public from public");
  });
}

/** Applies what is missing, as the owner, and checks the result. */
export async function updateDatabase(addresses: Omit<Addresses, "admin">): Promise<void> {
  const migrations = readMigrations();
  const applied = await connected(addresses.owner, (owner) => migrate(owner, migrations));
  console.log(`Migrations: ${applied.length} applied now, ${migrations.length} in all.`);
  await check(addresses);
  console.log("Checked: roles, owners, row-level security and extensions are right.");
}

/** Everything, from an empty server on. `extra` names more databases, which stay empty. */
export async function prepareDatabase(
  addresses: Addresses,
  extra: string[] = [],
): Promise<void> {
  const { host, pathname } = addresses.owner;
  if (Object.values(addresses).some((url) => url.host !== host)) {
    throw new Error("The four addresses do not all name the same host and port.");
  }
  if (
    addresses.app.pathname !== pathname ||
    addresses.maintenance.pathname !== pathname
  ) {
    throw new Error("The three roles do not all use the same database.");
  }
  const name = decodeURIComponent(pathname.slice(1));
  await connected(addresses.admin, async (admin) => {
    const { rows } = await admin.query<{ version: number }>(
      "select current_setting('server_version_num')::int / 10000 as version",
    );
    if (rows[0]?.version !== 17) {
      throw new Error(`This is PostgreSQL ${rows[0]?.version}, and it has to be 17.`);
    }
    for (const key of ["owner", "app", "maintenance"] as const) {
      await ensureRole(admin, roles[key], addresses[key]);
    }
  });
  for (const database of [name, ...extra]) {
    await makeDatabase(addresses.admin, database);
    console.log(`Database "${database}": ready.`);
  }
  await updateDatabase(addresses);
}

if (process.argv[1] === import.meta.filename) {
  guardOutput();
  await main(async () => {
    const environment = stagingEnvironment();
    const addresses: Addresses = {
      admin: readAddress("admin", environment),
      owner: readAddress("owner", environment),
      app: readAddress("app", environment),
      maintenance: readAddress("maintenance", environment),
    };
    await confirm(addresses.owner.hostname);
    await prepareDatabase(addresses);
  });
}
