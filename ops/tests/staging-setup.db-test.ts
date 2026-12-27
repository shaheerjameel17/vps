// PLT-2: `pnpm staging:setup` stops at every step in turn, against one PostgreSQL of its own
// and one stand-in account, and goes on from there with the next run.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedPassword } from "@vps/test-kit";
import { withClient } from "../db/admin";
import { repositoryRoot } from "../environment";
import { startOwnPostgres } from "../staging/own-postgres";
import type { Account } from "./support/setup-stand-in";

let server: Awaited<ReturnType<typeof startOwnPostgres>>;
const home = mkdtempSync(join(tmpdir(), "vps-staging-setup-"));
const accountFile = join(home, "account.json");
const settingsFile = join(home, ".config/vulto/staging.env");
const outputs: string[] = [];

const readAccount = () => JSON.parse(readFileSync(accountFile, "utf8")) as Account;
const changeAccount = (changes: Partial<Account>) =>
  writeFileSync(accountFile, JSON.stringify({ ...readAccount(), ...changes }));
const readFile = () => readFileSync(settingsFile, "utf8");
const settings = () => parseEnv(readFile()) as Record<string, string>;

function script(path: string, lines: string[] = [], env: Record<string, string> = {}) {
  const result = spawnSync(process.execPath, ["--import", "tsx", path], {
    cwd: repositoryRoot,
    encoding: "utf8",
    input: lines.map((line) => `${line}\n`).join(""),
    env: { ...process.env, HOME: home, STAND_IN_ACCOUNT: accountFile, ...env },
  });
  const output = result.stdout + result.stderr;
  // What a finished run shows at its very end is for its reader, and all else is for nobody.
  outputs.push(output.split("Staging is ready.")[0] ?? "");
  return { isOk: result.status === 0, output, last: output.trim().split("\n").at(-1) };
}
const setUp = (lines: string[] = [], fails = "", choice = "") =>
  script("ops/tests/support/setup-stand-in.ts", lines, {
    STAND_IN_FAILS: fails,
    STAND_IN_CHOICE: choice,
  });

const count = (table: string) =>
  withClient(server.url("postgres", new URL(server.superuser).password, "vps"), (all) =>
    all
      .query<{ count: number }>(`select count(*)::int as count from ${table}`)
      .then(({ rows }) => rows[0]?.count),
  );

beforeAll(async () => {
  server = await startOwnPostgres();
  const account: Account = {
    isSignedIn: false,
    accounts: [{ id: "a".repeat(32), name: "Vulto Example Account" }],
    subdomain: "example-account-name",
    certificates: [],
    connections: [],
    worker: null,
    changes: [],
    commands: [],
  };
  writeFileSync(accountFile, JSON.stringify(account));
});
afterAll(() => {
  server.stop();
  rmSync(home, { recursive: true });
});

describe("PLT-2 staging:setup goes on after a failure", () => {
  it("step a: the sign-in to Cloudflare", () => {
    const { isOk, last } = setUp([], "sign-in");
    expect(isOk).toBe(false);
    expect(last).toMatch(/^Stopped at step a.*was not finished.*run the same command/);

    expect(setUp([], "subdomain").last).toMatch(/step a.*Workers & Pages/);
  });

  it("step a: more than one account, and none chosen", () => {
    const { accounts } = readAccount();
    const second = { id: "b".repeat(32), name: "Somebody Else's Account" };
    changeAccount({ accounts: [...accounts, second] });
    expect(setUp().last).toMatch(/step a.*more than one account.*--account "the name"$/);
    expect(setUp([], "", "No such name").last).toMatch(/step a.*no Cloudflare account/);
    // The right one goes on to the next question, which nobody answers here.
    expect(setUp([], "", "Vulto Example Account").last).toMatch(/step b.*no answer/);
    expect(settings().STAGING_ACCOUNT_ID).toBe("a".repeat(32));
    // And is remembered, although there are still two.
    expect(setUp().last).toMatch(/step b/);
  });

  it("step b: the address of the database", () => {
    const wrong = new URL(server.administrator);
    wrong.password = "not-the-password-of-anybody";
    const { output, last } = setUp(["hello", "postgresql://user@host/db", wrong.href]);
    expect(output).toContain("That is not the address of a database.");
    expect(output).toContain("PlanetScale shows it only once.");
    expect(last).toMatch(/step b.*refused the user name or password.*reset/);
    const nobody = server.administrator.replace("provider_admin", "postgres");
    expect(setUp([nobody, nobody, nobody]).last).toMatch(/step b.*refused/);
  });

  it("step c: the file for the passwords", () => {
    const before = readFile();
    expect(setUp([server.administrator], "settings").last).toMatch(/step c/);
    expect(readFile()).toBe(before);
  });

  it("step d: the database", async () => {
    // The second database is in the way, so the run stops after the first one was made.
    await withClient(server.superuser, (all) => all.query("create database vps_perf"));
    const { last } = setUp([server.administrator]);
    expect(last).toMatch(/step d.*"vps_perf" is there already/);
    const { STAGING_DATABASE_URL: made, STAGING_DATABASE_READY: ready } = settings();
    expect(ready).toBeUndefined();
    await withClient(server.superuser, (all) => all.query("drop database vps_perf"));

    // The passwords that were made stay, and the administrator is asked for once more.
    expect(setUp([server.administrator, "no"]).last).toMatch(/step e.*nothing was conn/);
    expect(settings()).toMatchObject({
      STAGING_DATABASE_URL: made,
      STAGING_DATABASE_READY: "yes",
    });
    expect(readAccount().certificates).toEqual([]);
  });

  it("step e: the certificate and both connections", () => {
    expect(setUp(["yes"], "certificate").last).toMatch(/step e.*longer than usual/);
    expect(setUp([], "vps-staging").last).toMatch(/step e.*Cloudflare refused it/);
    expect(readAccount().connections).toHaveLength(0);
    expect(setUp([], "vps-staging-maintenance").last).toMatch(/step e.*refused/);
    expect(readAccount().connections).toHaveLength(1);
    expect(settings().STAGING_HYPERDRIVE_ID).toBeUndefined();
  });

  it("step f: the deploys, the first answer and the sample company", async () => {
    expect(setUp([], "first deploy").last).toMatch(/Wrangler could not deploy/);
    expect(readAccount().worker).toBeNull();
    const { last } = setUp([], "deploy");
    expect(last).toMatch(/Wrangler could not deploy the Worker.*same command again/);
    // The Worker is there, without the connection to itself that it cannot have yet.
    expect(readAccount().worker).toMatchObject({ hasItself: false, crons: [] });
    expect(setUp([], "health").last).toMatch(/step f.*does not answer after five/);
    expect(readAccount().worker).toMatchObject({ hasItself: true });
    expect(await count("tenancy.organization")).toBe(0);
  });

  it("step g: ends with the address, the email address and the password", async () => {
    const { isOk, output } = setUp();
    expect(isOk).toBe(true);
    const { STAGING_SAMPLE_PASSWORD: password } = settings();
    const [before = "", shown = ""] = output.split("Staging is ready.");
    expect(shown).toContain("https://vps-staging.example-account-name.workers.dev");
    expect(shown).toContain("owner@northwind-studio.example.com");
    expect(shown).toContain(password);
    expect(before).not.toContain(password);
    expect(await count("tenancy.organization")).toBe(2);
  });
});

describe("PLT-2 staging:setup once it is done", () => {
  it("made exactly what was allowed", () => {
    const { connections, worker, certificates } = readAccount();
    expect(connections.map(({ name }) => name)).toEqual([
      "vps-staging",
      "vps-staging-maintenance",
    ]);
    const [certificate] = certificates;
    for (const connection of connections) {
      expect(connection.caching).toEqual({ disabled: true });
      expect(connection.mtls).toEqual({
        ca_certificate_id: certificate?.id,
        sslmode: "verify-full",
      });
    }
    expect(connections.map(({ origin }) => origin.user)).toEqual([
      "vps_app",
      "vps_maintenance",
    ]);
    expect(certificates).toHaveLength(1);
    expect(worker?.crons).toHaveLength(2);
    expect(Object.keys(worker?.secrets ?? {})).toEqual(["AUTH_SECRET", "JOBS_SECRET"]);
  });

  it("a second run changes nothing that works and asks nothing", async () => {
    const [file, account, people] = [
      readFile(),
      readAccount(),
      await count('identity."user"'),
    ];
    const { isOk, output } = setUp();
    expect(isOk).toBe(true);
    expect(output).toContain(settings().STAGING_SAMPLE_PASSWORD);
    expect(readFile()).toBe(file);
    const after = readAccount();
    expect(after.connections).toEqual(account.connections);
    expect(after.certificates).toEqual(account.certificates);
    expect(after.worker).toEqual(account.worker);
    // Only the same product once more, and the question how far the certificate is.
    expect(after.changes.slice(account.changes.length)).toEqual([
      "POST /hyperdrive/mtls/bind",
      "deploy",
    ]);
    expect(await count('identity."user"')).toBe(people);
  });

  it("puts right what somebody changed, and only that", () => {
    const { connections, changes } = readAccount();
    const [first, second] = connections;
    if (!first || !second) throw new Error("There are no connections.");
    changeAccount({ connections: [{ ...first, caching: { disabled: false } }, second] });
    expect(setUp().isOk).toBe(true);
    expect(readAccount().connections).toEqual(connections);
    expect(
      readAccount()
        .changes.slice(changes.length)
        .filter((change) => change.startsWith("PATCH")),
    ).toEqual([`PATCH /hyperdrive/configs/${first.id}`]);
  });

  it("staging:sample changes the password, adds nothing and shows nothing", async () => {
    const before = settings();
    const people = await count('identity."user"');
    const { isOk, output } = script("ops/staging/sample.ts");
    expect(isOk).toBe(true);
    const after = settings();
    expect(after.STAGING_SAMPLE_PASSWORD).not.toBe(before.STAGING_SAMPLE_PASSWORD);
    expect({ ...after, STAGING_SAMPLE_PASSWORD: "" }).toEqual({
      ...before,
      STAGING_SAMPLE_PASSWORD: "",
    });
    expect(output).not.toContain(after.STAGING_SAMPLE_PASSWORD);
    expect(await count('identity."user"')).toBe(people);
    expect(await count("identity.auth_session")).toBe(0);
    // The setup signs in with the new one, so the stand-in has checked it.
    expect(setUp().output).toContain("the sign-in works");
  });

  it("refuses a file that others may read", () => {
    expect(statSync(settingsFile).mode & 0o777).toBe(0o600);
    chmodSync(settingsFile, 0o644);
    const { isOk, output } = setUp();
    expect(isOk).toBe(false);
    expect(output).toContain("chmod 600");
    chmodSync(settingsFile, 0o600);
  });

  it("no output holds a secret, an address, an id or the name of an account", () => {
    const values = settings();
    const { accounts, subdomain, commands } = readAccount();
    const password = (address = "") => new URL(address).password;
    const secrets = [
      password(server.administrator),
      password(values.STAGING_DATABASE_OWNER_URL),
      password(values.STAGING_DATABASE_URL),
      password(values.STAGING_DATABASE_MAINTENANCE_URL),
      values.STAGING_AUTH_SECRET ?? "",
      values.STAGING_JOBS_SECRET ?? "",
      values.STAGING_SAMPLE_PASSWORD ?? "",
      "a-token-of-the-stand-in-for-cloudflare",
      "not-the-password-of-anybody",
    ];
    const places = [
      values.STAGING_HOST ?? "",
      values.STAGING_HYPERDRIVE_ID ?? "",
      values.STAGING_HYPERDRIVE_MAINTENANCE_ID ?? "",
      subdomain,
      "founder@example.com",
      ...accounts.flatMap(({ id, name }) => [id, name]),
    ];
    expect(outputs.length).toBeGreaterThan(15);
    for (const value of [...secrets, ...places]) {
      expect(value.length).toBeGreaterThan(5);
      for (const output of outputs) expect(output).not.toContain(value);
    }
    // Other programs can read a command line, so no secret stands on one either.
    for (const value of secrets) {
      for (const command of commands) expect(command).not.toContain(value);
    }
    expect(readFile()).not.toContain(password(server.administrator));
    expect(readFile()).not.toContain(seedPassword);
  });
});
