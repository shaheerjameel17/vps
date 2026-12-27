// pnpm db:check: the migration step of CI (ARC-004 §4, ENG-002 §2).
import { randomBytes } from "node:crypto";
import { databaseUrls } from "../environment";
import { main, read } from "../run";
import {
  dropDatabase,
  ensureDatabase,
  ensureRoles,
  withClient,
  withClusterLock,
} from "./admin";
import { orderProblems, ownershipProblems } from "./checks";
import { migrate, readMigrations, sortMigrations, toMigration } from "./migrations";
import { urlsFor } from "./test-template";

/** The migrations of origin/main, which every deployed database already has. */
function readMain() {
  const paths = read("git", ["ls-tree", "-r", "--name-only", "origin/main", "server"])
    .split("\n")
    .filter((path) => path.includes("/db/migrations/"));
  return sortMigrations(
    paths.map((path) => {
      // Trailing newlines count, so this does not go through the trimming `read`.
      const sql = read("git", ["cat-file", "blob", `origin/main:${path}`], { raw: true });
      return toMigration(path, sql);
    }),
  );
}

await main(async () => {
  const here = readMigrations();
  const onMain = readMain();
  const problems = [...here.flatMap(ownershipProblems), ...orderProblems(onMain, here)];
  if (problems.length > 0) throw new Error(problems.join("\n"));
  const urls = databaseUrls();
  const scratch = urlsFor(`vps_check_${randomBytes(4).toString("hex")}`, urls);
  try {
    for (const [label, before] of [
      ["an empty database", []],
      ["the schema of main", onMain],
    ] as const) {
      await withClusterLock(urls.admin, async (admin) => {
        await ensureRoles(admin, urls);
        await dropDatabase(admin, new URL(scratch.owner).pathname.slice(1));
        await ensureDatabase(admin, scratch);
      });
      await withClient(scratch.owner, async (owner) => {
        await migrate(owner, [...before]);
        const applied = await migrate(owner, here);
        console.log(`Migrating ${label}: ${applied.length} applied.`);
      });
    }
  } finally {
    await withClient(urls.admin, (admin) =>
      dropDatabase(admin, new URL(scratch.owner).pathname.slice(1)),
    );
  }
});
