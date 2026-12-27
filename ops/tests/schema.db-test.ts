// Rules that every table of every module follows. New tables are covered by themselves.
import { createTestDatabase, type TestDatabase } from "@vps/test-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMigrations } from "../db/migrations";

const modules = [...new Set(readMigrations().map(({ module }) => module))];

/** Tables whose rows may belong to no organization, each with its reason. */
const optionalTenant = new Set([
  "jobs.job", // A job about a login, such as the email that verifies an address.
  "jobs.processed_job", // The marker of such a job.
  "kernel.idempotency_key", // A command sent before an organization exists is keyed per person.
]);

let database: TestDatabase;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.drop());

const list = async (sql: string) => {
  const rows = await database.query<{ name: string }>("owner", sql, [modules]);
  return rows.map(({ name }) => name);
};

const tenantTable = `
  select c.oid, n.nspname || '.' || c.relname as name, c.relrowsecurity, c.relforcerowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and n.nspname = any($1)
    and exists (select 1 from pg_attribute a
                where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped)`;

describe("I-ID-1 every tenant table", () => {
  it("exists (the checks below are not empty)", async () => {
    expect(await list(tenantTable)).toContain("audit.audit_event");
  });

  it("has row-level security, enabled and forced, with a policy", async () => {
    const open = await list(`select name from (${tenantTable}) t
      where not relrowsecurity or not relforcerowsecurity
        or not exists (select 1 from pg_policy p where p.polrelid = t.oid)`);
    expect(open).toEqual([]);
  });

  // Its own id is the tenant, so the query above does not find it by its org_id column.
  it("includes the organization itself", async () => {
    const rows = await database.query(
      "owner",
      `select relrowsecurity and relforcerowsecurity as forced,
        (select count(*)::int from pg_policy where polrelid = c.oid and polcmd = '*') as policies
       from pg_class c where c.oid = 'tenancy.organization'::regclass`,
    );
    expect(rows).toEqual([{ forced: true, policies: 1 }]);
  });

  it("has org_id NOT NULL, unless it is listed with a reason", async () => {
    const nullable = await list(`select name from (${tenantTable}) t
      join pg_attribute a on a.attrelid = t.oid and a.attname = 'org_id'
      where not a.attnotnull`);
    expect(new Set(nullable)).toEqual(optionalTenant);
  });

  it("with an id is unique on (org_id, id)", async () => {
    const missing = await list(`select name from (${tenantTable}) t
      where exists (select 1 from pg_attribute a where a.attrelid = t.oid and a.attname = 'id')
        and not exists (
          select 1 from pg_index i where i.indrelid = t.oid and i.indisunique
            and i.indpred is null and pg_get_indexdef(i.indexrelid) like '%(org_id, id)')`);
    expect(missing).toEqual([]);
  });

  it("points at another tenant table with org_id in the key", async () => {
    const plain = await list(`select t.name || ' ' || f.conname as name
      from (${tenantTable}) t
      join pg_constraint f on f.conrelid = t.oid and f.contype = 'f'
      join (${tenantTable}) other on other.oid = f.confrelid
      where not exists (
        select 1 from pg_attribute a
        where a.attrelid = t.oid and a.attname = 'org_id' and a.attnum = any(f.conkey))`);
    // Both rows of this pair may belong to no organization, and then a composite key with a
    // null would not be checked at all. Its policy already ties it to the same organization.
    expect(plain).toEqual(["jobs.processed_job processed_job_job_id_fkey"]);
  });
});

describe("ADR-005 database roles", () => {
  it("lets neither runtime role own a table, bypass a policy or join another role", async () => {
    const rows = await database.query(
      "owner",
      `
      select rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb,
        (select count(*)::int from pg_class where relowner = r.oid) as owned,
        (select count(*)::int from pg_auth_members where member = r.oid) as memberships
      from pg_roles r where rolname in ('vps_app', 'vps_maintenance') order by rolname`,
    );
    const nothing = {
      rolsuper: false,
      rolbypassrls: false,
      rolcreaterole: false,
      rolcreatedb: false,
      owned: 0,
      memberships: 0,
    };
    expect(rows).toEqual([
      { rolname: "vps_app", ...nothing },
      { rolname: "vps_maintenance", ...nothing },
    ]);
  });

  it("gives the maintenance role the job queue and the clean-up, and nothing else", async () => {
    // With "*" where it is the whole table, and else the columns.
    const rights =
      await list(`select n.nspname || '.' || c.relname || ' ' || lower(right_name)
        || ' ' || case when has_table_privilege('vps_maintenance', c.oid, right_name) then '*'
          else (select string_agg(attname, ',' order by attname) from pg_attribute
            where attrelid = c.oid and attnum > 0
              and has_column_privilege('vps_maintenance', c.oid, attnum, right_name)) end as name
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
        cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as right_name
      where c.relkind in ('r', 'p', 'v', 'm') and n.nspname = any($1)
        and case right_name
          when 'DELETE' then has_table_privilege('vps_maintenance', c.oid, right_name)
          else has_any_column_privilege('vps_maintenance', c.oid, right_name) end`);
    expect(rights.toSorted()).toEqual([
      "identity.auth_rate_limit delete *",
      "identity.auth_rate_limit select id,last_request",
      "identity.auth_session delete *",
      "identity.auth_session select expires_at,id",
      "identity.auth_verification delete *",
      "identity.auth_verification select expires_at,id",
      "jobs.job delete *",
      "jobs.job select *",
      "jobs.job update attempts,claim_id,finished_at,last_error,lease_until,run_at,status",
      "jobs.processed_job delete *",
      "jobs.processed_job select job_id",
      "kernel.idempotency_key delete *",
      "kernel.idempotency_key select created_at,id",
      "kernel.rate_limit delete *",
      "kernel.rate_limit select ends_at,key",
    ]);
  });

  it("I-ID-6 never lets the application delete audit, people or membership rows", async () => {
    const deletable = await list(`select n.nspname || '.' || c.relname as name
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p') and n.nspname = any($1) and n.nspname <> 'identity'
        and has_table_privilege('vps_app', c.oid, 'delete, truncate')`);
    expect(deletable).toEqual([]);
  });
});
