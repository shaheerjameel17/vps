// pnpm staging:deploy: the staging Worker (PLT-174). The repository is public, so the
// configuration names what it needs as <STAGING_…>. The values come from the environment or
// from the file that `pnpm staging:setup` wrote.
//
//   pnpm staging:deploy --dry-run   builds and checks everything, without an account
//   pnpm staging:deploy             refuses while one of the values is missing
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import typescript from "typescript";
import { repositoryRoot } from "../environment";
import { main, run } from "../run";
import { runWrangler, type Wrangler } from "./cloudflare";
import { guardOutput, stagingEnvironment } from "./settings";

const placeholder = /<(STAGING_[A-Z_]+)>/g;
const shapes: Record<string, RegExp> = {
  STAGING_HOST: /^(?!.*(?:^|[.-])(?:prod|production|live)(?:[.-]|$))[a-z0-9.-]+\.[a-z]+$/,
  STAGING_HYPERDRIVE_ID: /^[0-9a-f]{32}$/,
  STAGING_HYPERDRIVE_MAINTENANCE_ID: /^[0-9a-f]{32}$/,
};
const api = join(repositoryRoot, "apps/api");
export const readConfiguration = () => readFileSync(join(api, "wrangler.jsonc"), "utf8");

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

/**
 * The very first deploy of a Worker cannot name the Worker itself, which is not there yet. So
 * it goes without that connection and without the timer that uses it, and a full one follows.
 */
export function withoutItself(configuration: string): string {
  const { config } = typescript.parseConfigFileTextToJson("", configuration) as {
    config: { env: { staging: Record<string, unknown> } };
  };
  const { staging } = config.env;
  delete staging.services;
  staging.triggers = { crons: [] };
  return JSON.stringify(config);
}

export const buildWeb = () =>
  run("pnpm", ["exec", "turbo", "run", "build", "--filter=@vps/web"]);

export function deploy(
  configuration: string,
  options: {
    wrangler?: Wrangler;
    accountId?: string | undefined;
    isDryRun?: boolean;
    /** The Worker keeps the ones it has, unless there are new ones here. */
    secrets?: Record<string, string>;
  } = {},
): void {
  const { wrangler = runWrangler, accountId, isDryRun, secrets } = options;
  // Beside the original, because its paths start there. Git ignores both.
  const filled = join(api, "wrangler.staging.jsonc");
  const secretsFile = join(api, "wrangler.staging-secrets.json");
  try {
    writeFileSync(filled, configuration, { mode: 0o600 });
    if (secrets) writeFileSync(secretsFile, JSON.stringify(secrets), { mode: 0o600 });
    const result = wrangler(
      [
        ...["deploy", "--config", filled, "--env", "staging"],
        ...(isDryRun ? ["--dry-run", "--outdir", ".wrangler/staging"] : []),
        ...(secrets ? ["--secrets-file", secretsFile] : []),
      ],
      { accountId },
    );
    if (isDryRun) console.log(result.output);
    if (!result.isOk) {
      const reason = `${result.output}\n${result.errors}`.trim();
      throw new Error(`${reason}\nWrangler could not deploy the Worker.`);
    }
  } finally {
    rmSync(filled, { force: true });
    rmSync(secretsFile, { force: true });
  }
}

if (process.argv[1] === import.meta.filename) {
  guardOutput();
  await main(() => {
    const { values } = parseArgs({ options: { "dry-run": { type: "boolean" } } });
    const isDryRun = values["dry-run"] ?? false;
    const environment = isDryRun ? {} : stagingEnvironment();
    const { text, missing } = fillIn(readConfiguration(), environment);
    if (missing.length > 0 && !isDryRun) {
      throw new Error(
        `Not deployed. These are missing: ${missing.join(", ")}. pnpm staging:setup makes them.`,
      );
    }
    buildWeb();
    deploy(text, { isDryRun, accountId: environment.STAGING_ACCOUNT_ID });
    if (!isDryRun) console.log("Staging has the new version.");
  });
}
