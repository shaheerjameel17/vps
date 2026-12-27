// pnpm staging:deploy: the staging Worker (PLT-174). The repository is public, so the
// configuration names what it needs as <STAGING_…>, and the values come from the environment.
//
//   pnpm staging:deploy --dry-run   builds and checks everything, without an account
//   pnpm staging:deploy             refuses while one of the values is missing
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { repositoryRoot } from "../environment";
import { main, run } from "../run";

const placeholder = /<(STAGING_[A-Z_]+)>/g;
const shapes: Record<string, RegExp> = {
  STAGING_HOST: /^(?!.*(?:^|[.-])(?:prod|production|live)(?:[.-]|$))[a-z0-9.-]+\.[a-z]+$/,
  STAGING_MAIL_FROM: /^[^\s@"\\]+@[a-z0-9.-]+\.[a-z]+$/,
  STAGING_HYPERDRIVE_ID: /^[0-9a-f]{32}$/,
  STAGING_HYPERDRIVE_MAINTENANCE_ID: /^[0-9a-f]{32}$/,
};

/** Puts the values in, and says which are still missing. Never repeats a value. */
export function fillIn(
  configuration: string,
  env: Record<string, string | undefined>,
): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const text = configuration.replace(placeholder, (whole, name: string) => {
    const value = env[name];
    if (!value) {
      missing.add(name);
      return whole;
    }
    if (!shapes[name]?.test(value)) throw new Error(`${name} does not look right.`);
    return value;
  });
  return { text, missing: [...missing] };
}

if (process.argv[1] === import.meta.filename) {
  await main(() => {
    const { values } = parseArgs({ options: { "dry-run": { type: "boolean" } } });
    const isDryRun = values["dry-run"] ?? false;
    const api = join(repositoryRoot, "apps/api");
    const { text, missing } = fillIn(
      readFileSync(join(api, "wrangler.jsonc"), "utf8"),
      isDryRun ? {} : process.env,
    );
    if (missing.length > 0 && !isDryRun) {
      throw new Error(`Not deployed. Set these first: ${missing.join(", ")}.`);
    }
    run("pnpm", ["exec", "turbo", "run", "build", "--filter=@vps/web"]);
    // Beside the original, because its paths start there. Git ignores it.
    const filled = join(api, "wrangler.staging.jsonc");
    writeFileSync(filled, text, { mode: 0o600 });
    try {
      const output = ["--dry-run", "--outdir", ".wrangler/staging"];
      run(
        "pnpm",
        [
          ...["exec", "wrangler", "deploy", "--config", filled, "--env", "staging"],
          ...(isDryRun ? output : []),
        ],
        { cwd: api },
      );
    } finally {
      rmSync(filled);
    }
  });
}
