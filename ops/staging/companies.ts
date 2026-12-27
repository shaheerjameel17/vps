// The fictional companies of one proof run: made and removed through the owner connection.
import { randomBytes } from "node:crypto";
import type pg from "pg";
import { createTenants, seedTenants, type SeedOrganization } from "@vps/test-kit";

/** In every name and address of a run, so that a run removes only what a run made. */
const marker = "proof-";
export const newRun = () => `${marker}${randomBytes(4).toString("hex")}`;

/** How many people of the first company are Owners: each may send 120 commands a minute. */
const ownerCount = 4;

/** Two companies that nobody else has, whose logins have a password that nobody else knows. */
export async function makeCompanies(owner: pg.Client, run: string) {
  const [mine, theirs] = createTenants("S", run);
  // Not the person who works in both companies: that one may see the other.
  const theirEmails = new Set(theirs.people.map(({ email }) => email));
  const owners = mine.people
    .filter(({ status, email }) => status === "active" && !theirEmails.has(email))
    .slice(0, ownerCount);
  for (const person of owners) person.roles = ["owner"];
  const password = randomBytes(24).toString("base64url");
  const query = (text: string, values?: unknown[]) => owner.query(text, values);
  await seedTenants(query, "S", [mine, theirs], password);
  return { mine, theirs, owners, password };
}
export type Company = SeedOrganization;

/** Every table of organizations, those that point at another one first. */
export async function organizationTables(owner: pg.Client) {
  const { rows } = await owner.query<{ name: string; key: string; parents: string[] }>(`
    select c.oid::regclass::text as name,
      case when c.oid = 'tenancy.organization'::regclass then 'id' else 'org_id' end as key,
      array(select confrelid::regclass::text from pg_constraint
        where contype = 'f' and conrelid = c.oid and confrelid <> c.oid) as parents
    from pg_class c
    where c.relkind = 'r' and (c.oid = 'tenancy.organization'::regclass or exists (
      select from pg_attribute
      where attrelid = c.oid and attname = 'org_id' and not attisdropped))
    order by 1`);
  const sorted: typeof rows = [];
  let left = rows;
  while (left.length > 0) {
    const free = left.filter(
      ({ name }) => !left.some(({ parents }) => parents.includes(name)),
    );
    if (free.length === 0) throw new Error("The tables point at each other in a circle.");
    sorted.push(...free);
    left = left.filter((table) => !free.includes(table));
  }
  return sorted;
}

/**
 * Removes the companies and logins of a run, or of every run that was cut off an hour ago or
 * more. Their finished jobs stay: only the daily clean-up may delete those (PLT-169).
 */
export async function removeCompanies(owner: pg.Client, run?: string): Promise<number> {
  const { rows: users } = await owner.query<{
    id: string;
    login: string;
    organization: string | null;
  }>(
    `select u.id, u.auth_subject as login, u.last_organization_id as organization
     from identity."user" u join identity.auth_user a on a.id = u.auth_subject
     where u.email ~ ('@([a-z-]+-)?' || $1 || '\\.example\\.com$')
       and ($2 or a.created_at < now() - interval '1 hour')`,
    [run ?? `${marker}[0-9a-f]{8}`, run !== undefined],
  );
  const organizations = new Set(users.flatMap(({ organization }) => organization ?? []));
  const tables = await organizationTables(owner);
  await owner.query("begin");
  try {
    for (const id of organizations) {
      // The policies hold for the owner too, so nothing outside this company can go.
      await owner.query("select set_config('app.org_id', $1, true)", [id]);
      for (const { name, key } of tables) {
        await owner.query(`delete from ${name} where ${key} = $1`, [id]);
      }
    }
    const logins = users.map(({ login }) => login);
    await owner.query('delete from identity."user" where id = any($1)', [
      users.map(({ id }) => id),
    ]);
    for (const table of ["session", "account", "two_factor", "passkey"]) {
      await owner.query(`delete from identity.auth_${table} where user_id = any($1)`, [
        logins,
      ]);
    }
    await owner.query("delete from identity.auth_user where id = any($1)", [logins]);
    await owner.query("commit");
  } catch (error) {
    await owner.query("rollback");
    throw error;
  }
  return organizations.size;
}
