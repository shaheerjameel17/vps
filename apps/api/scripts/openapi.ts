// pnpm openapi: writes openapi.json. With --check it fails when the file is out of date.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildOpenApi } from "../src/openapi";

const file = join(import.meta.dirname, "../openapi.json");
const text = `${JSON.stringify(buildOpenApi(), null, 2)}\n`;
if (!process.argv.includes("--check")) writeFileSync(file, text);
else if (readFileSync(file, "utf8") !== text) {
  console.error("apps/api/openapi.json is out of date. Run pnpm openapi.");
  process.exitCode = 1;
}
