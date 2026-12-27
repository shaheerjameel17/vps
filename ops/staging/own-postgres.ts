// An empty PostgreSQL of its own in Docker, whose administrator is no superuser, like the one
// at the provider. The staging scripts change the passwords of roles, so their tests never
// touch the server that the worktrees share.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { withClient } from "../db/admin";
import { repositoryRoot } from "../environment";
import { read } from "../run";

const secret = () => randomBytes(24).toString("hex");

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

export async function startOwnPostgres() {
  const compose = readFileSync(join(repositoryRoot, "ops/compose.yaml"), "utf8");
  const image = /image: (postgres:\S+)/.exec(compose)?.[1];
  if (!image) throw new Error("ops/compose.yaml names no PostgreSQL image.");
  const name = `vps-staging-test-${randomBytes(4).toString("hex")}`;
  const passwords = { superuser: secret(), administrator: secret() };
  const settings = ["--rm", "--detach", "--name", name, "--publish", "127.0.0.1::5432"];
  const memory = ["--tmpfs", "/var/lib/postgresql/data", "--shm-size", "128m"];
  const server = ["postgres", "-c", "max_connections=200", "-c", "fsync=off"];
  read("docker", [
    ...["run", ...settings, ...memory],
    ...["--env", `POSTGRES_PASSWORD=${passwords.superuser}`],
    ...[image, ...server],
  ]);
  const stop = () => void read("docker", ["rm", "--force", "--volumes", name]);
  try {
    const port = read("docker", ["port", name, "5432/tcp"]).split(":").at(-1);
    const url = (user: string, password: string, database: string) =>
      `postgres://${user}:${password}@127.0.0.1:${port}/${database}`;
    const superuser = url("postgres", passwords.superuser, "postgres");
    await untilReady(superuser);
    // The rights that the provider's own default role has.
    await withClient(superuser, (client) =>
      client.query(
        `create role provider_admin login nosuperuser createrole createdb bypassrls
         password '${passwords.administrator}'`,
      ),
    );
    const administrator = url("provider_admin", passwords.administrator, "postgres");
    return { url, superuser, administrator, stop };
  } catch (error) {
    stop();
    throw error;
  }
}
