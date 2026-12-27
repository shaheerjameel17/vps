// pnpm db:types: the table types of every module, read from a freshly migrated database
// (ADR-006 option A). "--check" fails when a committed file is out of date.
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { databaseUrls, repositoryRoot } from "../environment";
import { main, read } from "../run";
import { readMigrations } from "./migrations";
import { ensureTemplate, urlsFor } from "./test-template";

await main(async () => {
  const isCheck = process.argv.includes("--check");
  const urls = databaseUrls();
  const { owner } = urlsFor(await ensureTemplate(urls), urls);
  const folder = mkdtempSync(join(tmpdir(), "vps-types-"));
  const modules = new Map(
    readMigrations().map(({ module, path }) => [module, path.split("/db/")[0] ?? ""]),
  );
  const outdated: string[] = [];
  try {
    for (const [module, path] of modules) {
      const generated = join(folder, `${module}.ts`);
      read("pnpm", [
        "exec",
        "kysely-codegen",
        "--dialect=postgres",
        `--url=${owner}`,
        "--camel-case",
        "--date-parser=string",
        `--include-pattern=${module}.*`,
        `--out-file=${generated}`,
      ]);
      read("pnpm", ["exec", "prettier", "--write", "--config=package.json", generated]);
      const text = readFileSync(generated, "utf8");
      const target = `${path}/db/types.ts`;
      const file = join(repositoryRoot, target);
      if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
      outdated.push(target);
      if (!isCheck) writeFileSync(file, text);
    }
  } finally {
    rmSync(folder, { recursive: true });
  }
  if (isCheck && outdated.length > 0) {
    throw new Error(`Out of date: ${outdated.join(", ")}. Run pnpm db:types.`);
  }
  console.log(
    isCheck ? "Table types are up to date." : `Written: ${outdated.join(", ") || "none"}`,
  );
});
