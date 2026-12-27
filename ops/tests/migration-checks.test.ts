import { describe, expect, it } from "vitest";
import { orderProblems, ownershipProblems } from "../db/checks";
import { readMigrations, toMigration } from "../db/migrations";

const migration = (sql: string, version = "20260101000000", module = "tenancy") =>
  toMigration(`server/platform/${module}/db/migrations/${version}_x.sql`, sql);

describe("ARC-004 §4 migration checks", () => {
  it("passes every migration of the repository", () => {
    expect(readMigrations().flatMap(ownershipProblems)).toEqual([]);
  });

  it.each([
    "create table jobs.other (id int)",
    "alter table jobs.job add column x int",
    "create unique index x on jobs.job (id)",
    "create policy p on jobs.job using (true)",
    "insert into jobs.job values (1)",
    "grant select on jobs.job to vps_app",
    "drop schema jobs",
  ])("refuses another module's schema: %s", (sql) => {
    expect(ownershipProblems(migration(sql))).toEqual([
      expect.stringContaining('changes the schema "jobs"'),
    ]);
  });

  it("allows a reference to another module, and comments that name one", () => {
    const sql = `-- drop table jobs.job;
      create table tenancy.a (id uuid references jobs.job (id));`;
    expect(ownershipProblems(migration(sql))).toEqual([]);
  });

  it("refuses a name without its schema, and a statement it does not know", () => {
    expect(ownershipProblems(migration("create table a (id int)"))).toHaveLength(1);
    expect(ownershipProblems(migration("set role postgres"))).toHaveLength(1);
  });

  it("refuses a timestamp older than main, and a changed or missing file of main", () => {
    const old = migration("create schema tenancy", "20260301000000");
    const late = migration("create table tenancy.a (id int)", "20260201000000");
    expect(orderProblems([old], [late, old])).toEqual([expect.stringContaining("older")]);
    expect(orderProblems([old], [])).toEqual([
      expect.stringContaining("no longer change"),
    ]);
    expect(orderProblems([old], [old])).toEqual([]);
  });
});
