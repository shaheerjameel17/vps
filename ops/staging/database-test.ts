// pnpm staging:database:test: runs the staging database script twice against an empty
// PostgreSQL of its own, where the admin role is no superuser, and then the isolation suites
// with the roles and the database that it made (PLT-174). Docker only; removed at the end.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repositoryRoot } from "../environment";
import { main, run } from "../run";
import { startOwnPostgres } from "./own-postgres";

const secret = () => randomBytes(24).toString("hex");

function prepare(env: Record<string, string>): string {
  const script = ["--import", "tsx", "ops/staging/database.ts"];
  const result = spawnSync(process.execPath, script, {
    cwd: repositoryRoot,
    encoding: "utf8",
    input: "127.0.0.1\n",
    env: { ...process.env, ...env },
  });
  const output = result.stdout + result.stderr;
  const passwords = Object.values(env).flatMap((value) =>
    URL.canParse(value) ? new URL(value).password : [],
  );
  if (passwords.some((password) => output.includes(password))) {
    throw new Error("The script printed a password.");
  }
  console.log(output);
  if (result.status !== 0) throw new Error("The script failed.");
  return output;
}

await main(async () => {
  const { url, administrator, stop } = await startOwnPostgres();
  // The values of the real staging stay out of this.
  const home = mkdtempSync(join(tmpdir(), "vps-staging-"));
  try {
    const urls = {
      admin: administrator,
      owner: url("vps_owner", secret(), "vps"),
      app: url("vps_app", secret(), "vps"),
      maintenance: url("vps_maintenance", secret(), "vps"),
    };
    const env = {
      HOME: home,
      STAGING_DATABASE_ADMIN_URL: urls.admin,
      STAGING_DATABASE_OWNER_URL: urls.owner,
      STAGING_DATABASE_URL: urls.app,
      STAGING_DATABASE_MAINTENANCE_URL: urls.maintenance,
    };
    prepare(env);
    const second = prepare(env);
    if (!second.includes("Migrations: 0 applied now")) {
      throw new Error("The second run applied a migration again.");
    }
    const suites = ["apps/api/tests/isolation", "ops/tests/schema"];
    Object.assign(process.env, {
      VPS_TEST_TEMPLATE: "vps",
      DATABASE_ADMIN_URL: urls.admin,
      DATABASE_OWNER_URL: urls.owner,
      DATABASE_URL: urls.app,
      DATABASE_MAINTENANCE_URL: urls.maintenance,
    });
    run("pnpm", ["test:db", ...suites]);
    console.log("The staging database script works without a superuser.");
  } finally {
    rmSync(home, { recursive: true });
    stop();
  }
});
