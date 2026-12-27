// Where the staging scripts work. Everything comes from the environment, and no value of it is
// ever printed: an address holds a password.
import pg from "pg";
import { assertDatabaseHostAllowed, isLoopback } from "@vps/server-platform/kernel";

/** The setting that holds each address, and the role that signs in with it. */
const databaseSettings = {
  admin: { name: "STAGING_DATABASE_ADMIN_URL", role: null },
  owner: { name: "STAGING_DATABASE_OWNER_URL", role: "vps_owner" },
  app: { name: "STAGING_DATABASE_URL", role: "vps_app" },
  maintenance: { name: "STAGING_DATABASE_MAINTENANCE_URL", role: "vps_maintenance" },
} as const;
export type DatabaseRole = keyof typeof databaseSettings;

const minimumPasswordLength = 24;

/** Reads one address, and refuses one that cannot be right before anything is sent there. */
export function readAddress(
  role: DatabaseRole,
  env: Record<string, string | undefined>,
): URL {
  const { name, role: roleName } = databaseSettings[role];
  const refuse = (problem: string) => new Error(`${name} ${problem}.`);
  const value = env[name];
  if (!value) throw refuse("is missing");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw refuse("is not an address");
  }
  if (!/^postgres(ql)?:$/.test(url.protocol) || url.pathname.length < 2) {
    throw refuse("has to be a postgres:// address that names a database");
  }
  // Refuses a host that looks like production (ENG-001 §5).
  assertDatabaseHostAllowed("staging", value);
  const isLocal = isLoopback(url.hostname);
  if (!isLocal && url.port !== "" && url.port !== "5432") {
    throw refuse("has to use port 5432, the direct one: a pooler cannot run migrations");
  }
  if (roleName) {
    // PlanetScale adds ".<branch id>" to the name of the role that signs in.
    const [user] = decodeURIComponent(url.username).split(".");
    if (user !== roleName) throw refuse(`has to sign in as ${roleName}`);
    if (decodeURIComponent(url.password).length < minimumPasswordLength) {
      throw refuse(`needs a password of at least ${minimumPasswordLength} characters`);
    }
  }
  return url;
}

/**
 * Always with TLS and with the certificate and the host name checked, whatever the address
 * says about it. Only a database on this machine is reached without.
 */
export async function connected<Result>(
  url: URL,
  work: (client: pg.Client) => Promise<Result>,
): Promise<Result> {
  const client = new pg.Client({
    host: url.hostname,
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    ssl: isLoopback(url.hostname) ? false : { rejectUnauthorized: true },
    connectionTimeoutMillis: 15_000,
  });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

export function withDatabase(url: URL, name: string): URL {
  const next = new URL(url);
  next.pathname = `/${encodeURIComponent(name)}`;
  return next;
}
