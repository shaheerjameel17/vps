// pnpm staging:database:test: runs the staging database script twice against an empty
// PostgreSQL of its own, where the admin role is no superuser, and then the isolation suites
// with the roles and the database that it made (PLT-174). Docker only; removed at the end.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { withClient } from "../db/admin";
import { repositoryRoot } from "../environment";
import { main, read, run } from "../run";

const secret = () => randomBytes(24).toString("hex");
const image = /image: (postgres:\S+)/.exec(
  readFileSync(join(repositoryRoot, "ops/compose.yaml"), "utf8"),
)?.[1];

async function untilReady(url: string): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await withClient(url, async () => undefined);
    } catch (error) {
      if (attempt === 120) throw error;
      await setTimeout(250);
    }
  }
}

function prepare(env: Record<string, string>, secrets: string[]): string {
  const result = spawnSync("pnpm", ["staging:database"], {
    cwd: repositoryRoot,
    encoding: "utf8",
    input: "127.0.0.1\n",
    env: { ...process.env, ...env },
  });
  const output = result.stdout + result.stderr;
  const shown = secrets.filter((value) => output.includes(value));
  if (shown.length > 0) throw new Error("The script printed a password.");
  console.log(output);
  if (result.status !== 0) throw new Error("The script failed.");
  return output;
}

await main(async () => {
  if (!image) throw new Error("ops/compose.yaml names no PostgreSQL image.");
  const name = `vps-staging-test-${randomBytes(4).toString("hex")}`;
  const passwords = {
    superuser: secret(),
    admin: secret(),
    owner: secret(),
    app: secret(),
    maintenance: secret(),
  };
  const settings = ["--rm", "--detach", "--name", name, "--publish", "127.0.0.1::5432"];
  const memory = ["--tmpfs", "/var/lib/postgresql/data", "--shm-size", "128m"];
  const server = ["postgres", "-c", "max_connections=200", "-c", "fsync=off"];
  read("docker", [
    ...[
      "run",
      ...settings,
      ...memory,
      "--env",
      `POSTGRES_PASSWORD=${passwords.superuser}`,
    ],
    ...[image, ...server],
  ]);
  try {
    const port = read("docker", ["port", name, "5432/tcp"]).split(":").at(-1);
    const url = (user: string, password: string, database = "vps") =>
      `postgres://${user}:${password}@127.0.0.1:${port}/${database}`;
    const superuser = url("postgres", passwords.superuser, "postgres");
    await untilReady(superuser);
    // The rights that the provider's own admin role has.
    await withClient(superuser, (client) =>
      client.query(
        `create role provider_admin login nosuperuser createrole createdb bypassrls
         password '${passwords.admin}'`,
      ),
    );
    const urls = {
      admin: url("provider_admin", passwords.admin, "postgres"),
      owner: url("vps_owner", passwords.owner),
      app: url("vps_app", passwords.app),
      maintenance: url("vps_maintenance", passwords.maintenance),
    };
    const env = {
      STAGING_DATABASE_ADMIN_URL: urls.admin,
      STAGING_DATABASE_OWNER_URL: urls.owner,
      STAGING_DATABASE_URL: urls.app,
      STAGING_DATABASE_MAINTENANCE_URL: urls.maintenance,
    };
    prepare(env, Object.values(passwords));
    const second = prepare(env, Object.values(passwords));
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
    read("docker", ["rm", "--force", "--volumes", name]);
  }
});
