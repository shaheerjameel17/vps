// Forward-only migrations across modules (ARC-004 §4, ADR-006 option A).
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type pg from "pg";
import { repositoryRoot } from "../environment";

export type Migration = {
  /** Repository path, with forward slashes. */
  path: string;
  /** The timestamp in the file name: the order, and the identity. */
  version: string;
  module: string;
  sql: string;
};

const fileName =
  /^server\/(platform|vps)\/([a-z]+)\/db\/migrations\/(\d{14})_[a-z0-9_]+\.sql$/;

export function toMigration(path: string, sql: string): Migration {
  const match = fileName.exec(path);
  if (!match?.[2] || !match[3]) {
    throw new Error(
      `${path}: name a migration server/<layer>/<module>/db/migrations/<YYYYMMDDHHMMSS>_<what>.sql`,
    );
  }
  return { path, version: match[3], module: match[2], sql };
}

export function sortMigrations(migrations: Migration[]): Migration[] {
  const sorted = migrations.toSorted((a, b) => (a.version < b.version ? -1 : 1));
  sorted.forEach((migration, index) => {
    if (sorted[index + 1]?.version === migration.version) {
      throw new Error(`Two migrations have the timestamp ${migration.version}.`);
    }
  });
  return sorted;
}

export function readMigrations(root = repositoryRoot): Migration[] {
  const paths = globSync("server/*/*/db/migrations/*", { cwd: root });
  return sortMigrations(
    paths.map((path) => toMigration(path, readFileSync(join(root, path), "utf8"))),
  );
}

export function checksum(migration: Migration): string {
  return createHash("sha256").update(migration.sql).digest("hex");
}

/** One value for a set of migrations, so a migrated template can be reused. */
export function fingerprint(migrations: Migration[]): string {
  const hash = createHash("sha256");
  for (const migration of migrations)
    hash.update(`${migration.version}${checksum(migration)}`);
  return hash.digest("hex").slice(0, 12);
}

/** Applies what is missing, in order, as the owner role. Returns the applied paths. */
export async function migrate(
  owner: pg.Client,
  migrations = readMigrations(),
): Promise<string[]> {
  await owner.query(`create table if not exists public.schema_migration (
    version text primary key,
    module text not null,
    checksum text not null,
    applied_at timestamptz not null default now()
  )`);
  const { rows } = await owner.query<{ version: string; checksum: string }>(
    "select version, checksum from public.schema_migration order by version",
  );
  const applied = new Map(rows.map((row) => [row.version, row.checksum]));
  const newest = rows.at(-1)?.version ?? "";
  const pending: Migration[] = [];
  for (const migration of migrations) {
    const known = applied.get(migration.version);
    if (known === undefined) {
      if (migration.version < newest) {
        throw new Error(
          `${migration.path} is older than an applied migration. Rename its timestamp, or run pnpm db:reset (ENG-001 §7).`,
        );
      }
      pending.push(migration);
    } else if (known !== checksum(migration)) {
      throw new Error(
        `${migration.path} changed after it was applied. Migrations are forward-only: add a new one, or run pnpm db:reset.`,
      );
    }
  }
  for (const migration of pending) {
    await owner.query("begin");
    try {
      await owner.query(migration.sql);
      await owner.query(
        "insert into public.schema_migration (version, module, checksum) values ($1, $2, $3)",
        [migration.version, migration.module, checksum(migration)],
      );
      await owner.query("commit");
    } catch (error) {
      await owner.query("rollback");
      throw new Error(
        `${migration.path} failed: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
  }
  return pending.map((migration) => migration.path);
}
