// `pnpm size:web` (ARC-008 §3): the JavaScript a person downloads before the first page works,
// and what each page adds to it, gzipped. Run after the build. In CI the table is also written
// to the job summary. Fails when a budget is exceeded.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

type Chunk = { file: string; imports?: string[]; isEntry?: boolean; src?: string };

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const budgets = JSON.parse(read("size-limit.json")) as { shell: number; route: number };
const manifest = JSON.parse(read("dist/.vite/manifest.json")) as Record<string, Chunk>;

/** The chunk and everything it imports at once. */
function closure(name: string, found = new Set<string>()): Set<string> {
  if (found.has(name)) return found;
  found.add(name);
  for (const next of manifest[name]?.imports ?? []) closure(next, found);
  return found;
}
const sizes = new Map<string, number>();
function bytes(names: Iterable<string>): number {
  let total = 0;
  for (const name of names) {
    const file = manifest[name]?.file ?? "";
    if (!file.endsWith(".js")) continue;
    if (!sizes.has(file)) {
      sizes.set(file, gzipSync(readFileSync(join(root, "dist", file))).length);
    }
    total += sizes.get(file) ?? 0;
  }
  return total;
}

const shell = new Set([...closure("index.html"), ...closure("src/shell/Shell.tsx")]);
const rows = [{ name: "Shell", size: bytes(shell), budget: budgets.shell }];
for (const [name, { src, isEntry }] of Object.entries(manifest)) {
  if (!src || isEntry || shell.has(name) || !/\.tsx?$/.test(src)) continue;
  const added = [...closure(name)].filter((chunk) => !shell.has(chunk));
  rows.push({ name: src, size: bytes(added), budget: budgets.route });
}

const kilobytes = (value: number) => `${(value / 1000).toFixed(1)} kB`;
const table = [
  "| Web app, gzip | Size | Budget |",
  "| -- | -- | -- |",
  ...rows.map(
    ({ name, size, budget }) => `| ${name} | ${kilobytes(size)} | ${kilobytes(budget)} |`,
  ),
].join("\n");
console.log(table);
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) appendFileSync(summary, `${table}\n`);

for (const { name, size, budget } of rows) {
  if (size <= budget) continue;
  console.error(`ERROR: ${name} is ${kilobytes(size)}, over ${kilobytes(budget)}.`);
  process.exitCode = 1;
}
