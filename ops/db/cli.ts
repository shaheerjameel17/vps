// pnpm db:new | db:migrate | db:reset (ENG-001 §4)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { databaseName, databaseUrls, repositoryRoot } from "../environment";
import { main } from "../run";
import {
  dropDatabase,
  ensureDatabase,
  ensureRoles,
  withClient,
  withClusterLock,
} from "./admin";
import { migrate, readMigrations } from "./migrations";

export async function prepareDatabase(options: { reset: boolean }): Promise<void> {
  const urls = databaseUrls();
  await withClusterLock(urls.admin, async (admin) => {
    await ensureRoles(admin, urls);
    if (options.reset) await dropDatabase(admin, databaseName(urls.owner));
    await ensureDatabase(admin, urls);
  });
  const applied = await withClient(urls.owner, (owner) => migrate(owner));
  console.log(
    `Database ${databaseName(urls.owner)}: ${applied.length} migration(s) applied.`,
  );
}

function newMigration(module: string | undefined, name: string | undefined): void {
  if (!module || !name || !/^[a-z]+$/.test(module) || !/^[a-z0-9_]+$/.test(name)) {
    throw new Error("Usage: pnpm db:new <module> <what_it_does>");
  }
  const folder = ["platform", "vps"]
    .map((layer) => join("server", layer, module))
    .find((path) => existsSync(join(repositoryRoot, path)));
  if (!folder) throw new Error(`There is no server module named "${module}".`);
  const now = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const newest = readMigrations().at(-1)?.version ?? "";
  // Never older than the newest, even when that one carries a later clock (ARC-004 §4).
  const version = now > newest ? now : String(BigInt(newest) + 1n);
  const path = join(folder, "db", "migrations", `${version}_${name}.sql`);
  mkdirSync(dirname(join(repositoryRoot, path)), { recursive: true });
  writeFileSync(join(repositoryRoot, path), `-- ${name.replaceAll("_", " ")}\n`);
  console.log(path);
}

if (process.argv[1] === import.meta.filename) {
  await main(async () => {
    const [command, ...args] = process.argv.slice(2);
    if (command === "migrate") return prepareDatabase({ reset: false });
    if (command === "reset") return prepareDatabase({ reset: true });
    if (command === "new") return newMigration(args[0], args[1]);
    throw new Error("Usage: cli.ts new | migrate | reset");
  });
}
