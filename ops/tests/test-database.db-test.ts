import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "@vps/test-kit";

let one: TestDatabase;
let two: TestDatabase;
beforeAll(async () => {
  [one, two] = await Promise.all([createTestDatabase(), createTestDatabase()]);
});
afterAll(() => Promise.all([one.drop(), two.drop()]));

describe("PLT-8 test databases", () => {
  it("gives two workers a database each, under this run's own prefix", async () => {
    expect(one.name).not.toBe(two.name);
    expect(one.name.startsWith(inject("testDatabase").prefix)).toBe(true);
    await one.query("owner", "create table public.only_here (id int)");
    const [found] = await two.query<{ found: string | null }>(
      "owner",
      "select to_regclass('public.only_here')::text as found",
    );
    expect(found?.found).toBeNull();
  });

  it("clones a migrated template, extensions included (ARC-004 §2)", async () => {
    const rows = await one.query<{ extname: string }>(
      "app",
      "select extname from pg_extension order by extname",
    );
    expect(rows.map((row) => row.extname)).toEqual(
      expect.arrayContaining(["btree_gist", "citext", "pg_stat_statements", "pgcrypto"]),
    );
  });
});
