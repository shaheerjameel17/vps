// mise exec -- pnpm --filter @vps/ui tokens:build   writes the generated files
// mise exec -- pnpm --filter @vps/ui tokens:check   fails if the committed files are stale
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generate, readSource } from "./generate.ts";

const root = join(import.meta.dirname, "..");
const committed = join(root, "src/tokens/generated");

function write(directory: string, files: Record<string, string>) {
  mkdirSync(directory, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(directory, name), content);
  }
}

const files = generate(readSource(join(root, "tokens")));

if (process.argv.includes("--check")) {
  const temporary = mkdtempSync(join(tmpdir(), "vps-tokens-"));
  try {
    write(temporary, files);
    const stale = Object.keys(files).filter((name) => {
      const current = join(committed, name);
      return (
        !existsSync(current) ||
        readFileSync(current, "utf8") !== readFileSync(join(temporary, name), "utf8")
      );
    });
    if (stale.length > 0) {
      console.error(
        `Stale generated token files: ${stale.join(", ")}\n` +
          "Run: mise exec -- pnpm --filter @vps/ui tokens:build",
      );
      process.exitCode = 1;
    } else {
      console.log("Generated token files are up to date.");
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
} else {
  write(committed, files);
  console.log(`Wrote ${Object.keys(files).join(", ")}`);
}
