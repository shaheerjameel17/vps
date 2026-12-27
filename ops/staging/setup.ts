// pnpm staging:setup: staging from nothing to a sign-in, for the founder to run in a terminal
// of their own (PLT-2). Everything it makes is kept in ~/.config/vulto/staging.env before it is
// used, so it can stop anywhere and be run again: what is right already stays as it is.
//
//   pnpm staging:setup --account "the name"   when the sign-in opens more than one account
import { createHash, randomBytes, X509Certificate } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { rootCertificates, type DetailedPeerCertificate, type TLSSocket } from "node:tls";
import { parseArgs } from "node:util";
import type pg from "pg";
import { auth } from "@vps/contracts";
import { assertDatabaseHostAllowed } from "@vps/server-platform/kernel";
import { ApiError, createApiClient } from "../../packages/api-client/src";
import { main } from "../run";
import { connected, readAddress, withDatabase } from "./addresses";
import {
  createApi,
  databaseAuthority,
  ensureConnection,
  hasWorker,
  runWrangler,
  signIn,
  workerHost,
  workerName,
  type Api,
  type Wrangler,
} from "./cloudflare";
import { prepareDatabase, roles, updateDatabase } from "./database";
import { buildWeb, deploy, fillIn, readConfiguration, withoutItself } from "./deploy";
import { addSample, changeSamplePassword, newPassword, sampleOwner } from "./sample";
import {
  guardOutput,
  hideAddress,
  hideValue,
  keepPrivate,
  readSettings,
  reveal,
  saveSettings,
  type Settings,
} from "./settings";
import { openTerminal, type Ask } from "./terminal";

/** Everything outside this computer, so that a test can stand in for it. */
export type Outside = {
  wrangler: Wrangler;
  request: typeof fetch;
  build: () => void;
  rootCertificate: (database: URL) => Promise<string>;
  pause: (milliseconds: number) => Promise<unknown>;
};
export const outside: Outside = {
  wrangler: runWrangler,
  request: fetch,
  build: buildWeb,
  rootCertificate: readRootCertificate,
  pause: setTimeout,
};

const databaseName = "vps";
/** Empty, for the measurement of row-level security, which drops it at its end. */
export const measurementDatabase = "vps_perf";
const secret = () => randomBytes(32).toString("hex");

export async function setUp(
  world: Outside,
  ask: Ask,
  options: { account?: string | undefined } = {},
): Promise<void> {
  let settings = readSettings();
  keepPrivate(settings);
  const save = (changes: Settings) => {
    settings = saveSettings(changes);
    keepPrivate(settings);
  };
  const { wrangler, request, pause } = world;

  const cloudflare = await step("a", "Cloudflare sign-in", async () => {
    const account = signIn(wrangler, {
      name: options.account,
      id: settings.STAGING_ACCOUNT_ID,
    });
    const api = createApi(wrangler, account.id, request);
    const host = await workerHost(api);
    save({ STAGING_ACCOUNT_ID: account.id, STAGING_HOST: host });
    return api;
  });

  // A database that an earlier run finished needs no administrator any more.
  const isReady = await isDatabaseReady(settings);
  const administrator = isReady
    ? null
    : await step("b", "the database's address", () => askForAdministrator(ask));

  await step("c", "passwords and secrets", () => {
    save({
      STAGING_AUTH_SECRET: settings.STAGING_AUTH_SECRET ?? secret(),
      STAGING_JOBS_SECRET: settings.STAGING_JOBS_SECRET ?? secret(),
      STAGING_SAMPLE_PASSWORD: settings.STAGING_SAMPLE_PASSWORD ?? newPassword(),
      ...(administrator ? roleAddresses(administrator, settings) : {}),
    });
    console.log("Made and kept on this computer.");
  });
  const addresses = () => ({
    owner: readAddress("owner", settings),
    app: readAddress("app", settings),
    maintenance: readAddress("maintenance", settings),
  });

  await step("d", "the database", async () => {
    if (administrator) {
      const all = { admin: administrator, ...addresses() };
      await prepareDatabase(all, [measurementDatabase]);
      save({ STAGING_DATABASE_READY: "yes" });
    } else {
      await updateDatabase(addresses());
    }
  });

  await step("e", "the connections to the database", () =>
    connect(cloudflare, world, ask, addresses(), settings, save),
  );

  const address = `https://${settings.STAGING_HOST}`;
  await step("f", "the product itself", async () => {
    const { text, missing } = fillIn(readConfiguration(), settings);
    if (missing.length > 0) throw new Error(`These are missing: ${missing.join(", ")}.`);
    const { STAGING_ACCOUNT_ID: accountId } = settings;
    const secrets = {
      AUTH_SECRET: settings.STAGING_AUTH_SECRET ?? "",
      JOBS_SECRET: settings.STAGING_JOBS_SECRET ?? "",
    };
    world.build();
    if (!(await hasWorker(cloudflare))) {
      deploy(withoutItself(text), { wrangler, accountId, secrets });
      console.log("Deployed for the first time.");
    }
    deploy(text, { wrangler, accountId, secrets });
    console.log("Deployed. Waiting for its first answer.");
    await untilHealthy(address, request, pause);

    const { owner } = addresses();
    const password = settings.STAGING_SAMPLE_PASSWORD ?? "";
    const isNew = await addSample(owner, password);
    console.log(`The sample companies ${isNew ? "were added" : "are there already"}.`);
    const mayEnter = () => patiently(() => maySignIn(address, password, request), pause);
    if (!(await mayEnter())) {
      await changeSamplePassword(owner, password);
      if (!(await mayEnter())) {
        throw new Error("The product answers, and refuses the sign-in it should accept.");
      }
    }
    console.log("Tried it: the sign-in works.");
  });

  // Step g. Only here, and only for the person at this terminal.
  reveal(
    [
      "",
      "Staging is ready. Keep these three lines to yourself:",
      "",
      `  Address:   ${address}`,
      `  Email:     ${sampleOwner}`,
      `  Password:  ${settings.STAGING_SAMPLE_PASSWORD}`,
      "",
      "You can close this window. Running the command again shows them again.",
    ].join("\n"),
  );
}

async function step<Result>(
  letter: string,
  name: string,
  work: () => Promise<Result> | Result,
): Promise<Result> {
  console.log(`\nStep ${letter}: ${name}`);
  try {
    return await work();
  } catch (error) {
    const problem = explain(error);
    const advice = problem.includes("staging:setup")
      ? ""
      : " Nothing is lost: run the same command again.";
    throw new Error(`\nStopped at step ${letter}, ${name}. ${problem}${advice}`, {
      cause: error,
    });
  }
}

/** What went wrong in plain words, for the errors that a person can do something about. */
export function explain(error: unknown): string {
  const { code, message } = error as { code?: unknown; message?: unknown };
  switch (code) {
    case "28P01":
    case "28000":
    case "08P01":
      return "The database refused the user name or password. In PlanetScale, reset the credentials of the default role and paste the new ones.";
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return "The database's host name was not found. Check the internet connection and the address.";
    case "ECONNREFUSED":
    case "ECONNRESET":
    case "ETIMEDOUT":
      return "The database does not answer. Wait a minute if it is new.";
    case "53300":
      return "The database has no free connection. Wait a minute.";
    default: {
      const text = typeof message === "string" && message ? message : "Unknown problem.";
      return /[.!?"]$/.test(text) ? text : `${text}.`;
    }
  }
}

async function isDatabaseReady(settings: Settings): Promise<boolean> {
  if (!settings.STAGING_DATABASE_READY) return false;
  try {
    for (const role of ["owner", "app", "maintenance"] as const) {
      await connected(readAddress(role, settings), async () => undefined);
    }
    return true;
  } catch (error) {
    // Gone, or with other passwords: then it is prepared again. Anything else is no reason.
    const { code } = error as { code?: string };
    if (code === "28P01" || code === "3D000" || code === "ENOTFOUND") return false;
    throw new Error(`\n${explain(error)} Then run the same command again.`, {
      cause: error,
    });
  }
}

async function askForAdministrator(ask: Ask): Promise<URL> {
  console.log(
    "From the PlanetScale page of the default role, paste the connection address, or only the Host. You will not see what you paste. It is used now and not kept.",
  );
  for (let attempt = 1; ; attempt += 1) {
    try {
      const pasted = await ask("Address or Host, then Enter: ", { isHidden: true });
      const address = isHost(pasted)
        ? fromParts({
            host: pasted,
            user: await ask("Username, then Enter: ", { isHidden: true }),
            password: await ask("Password, then Enter: ", { isHidden: true }),
          })
        : parseAddress(pasted);
      hideAddress(address.href);
      const { rows } = await connected(address, (client) =>
        client.query<{ mayCreate: boolean }>(
          `select rolcreaterole and rolcreatedb as "mayCreate" from pg_roles
           where rolname = current_user`,
        ),
      );
      if (!rows[0]?.mayCreate) throw new Error("That is not the default role.");
      console.log("The database answers.");
      return address;
    } catch (error) {
      if (attempt === 3 || /no answer/.test(String(error))) throw error;
      console.log(`${explain(error)} Try once more.`);
    }
  }
}

const isHost = (text: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(text);

/** Reads a postgres:// address, or the line for `psql`, out of whatever was pasted. */
export function parseAddress(pasted: string): URL {
  const problem =
    "That is not the address of a database. It starts with postgresql:// and holds the password.";
  const [found] = /postgres(?:ql)?:\/\/[^\s'"`]+/.exec(pasted) ?? [];
  if (found) {
    if (!URL.canParse(found)) throw new Error(problem);
    const url = new URL(found);
    return fromParts({
      host: url.hostname,
      port: url.port,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
    });
  }
  const part = (name: string) =>
    new RegExp(`(?:^|[\\s'"])${name}=([^\\s'"]+)`).exec(pasted)?.[1] ?? "";
  const [host, port] = [part("host"), part("port")];
  if (!host) throw new Error(problem);
  return fromParts({ host, port, user: part("user"), password: part("password") });
}

function fromParts(parts: {
  host: string;
  port?: string;
  user: string;
  password: string;
}): URL {
  const { host, port = "", user, password } = parts;
  if (!user) throw new Error("The user name is missing.");
  if (!password || /^[<{*[•]|^your/i.test(password)) {
    throw new Error("The password is missing: PlanetScale shows it only once.");
  }
  const url = new URL(`postgres://${host}/postgres`);
  // The pooler listens on 6432, and it cannot make a database.
  url.port = port === "6432" ? "5432" : port;
  url.username = encodeURIComponent(user);
  url.password = encodeURIComponent(password);
  assertDatabaseHostAllowed("staging", url.href);
  return url;
}

/** The three roles on the same server, with the passwords of an earlier run if there are any. */
function roleAddresses(administrator: URL, settings: Settings): Settings {
  // PlanetScale signs a role in as "<role>.<branch id>".
  const branch = decodeURIComponent(administrator.username).split(".").slice(1);
  const address = (role: string, earlier: string | undefined) => {
    const url = withDatabase(administrator, databaseName);
    url.username = encodeURIComponent([role, ...branch].join("."));
    url.password = earlier ? new URL(earlier).password : secret();
    return url.href;
  };
  return {
    STAGING_DATABASE_OWNER_URL: address(roles.owner, settings.STAGING_DATABASE_OWNER_URL),
    STAGING_DATABASE_URL: address(roles.app, settings.STAGING_DATABASE_URL),
    STAGING_DATABASE_MAINTENANCE_URL: address(
      roles.maintenance,
      settings.STAGING_DATABASE_MAINTENANCE_URL,
    ),
  };
}

/** Step e: the certificate and the two connections. */
async function connect(
  cloudflare: Api,
  { rootCertificate, pause }: Outside,
  ask: Ask,
  { app, maintenance }: Record<"app" | "maintenance", URL>,
  settings: Settings,
  save: (changes: Settings) => void,
): Promise<void> {
  const authority = await databaseAuthority(
    cloudflare,
    await rootCertificate(app),
    async (name) => {
      console.log(
        `To check that it really talks to your database, Cloudflare needs a copy of the public certificate behind it. That adds one free entry to your Cloudflare account, under the name ${name}. It is public and holds no secret.`,
      );
      const answer = await ask("May it be added? Type yes, then Enter: ");
      return /^y(es)?$/i.test(answer);
    },
    pause,
  );
  console.log("Cloudflare knows the database's certificate.");
  const limits = connectionLimits(await maxConnections(app));
  const wanted = [
    { name: workerName, database: app, connectionLimit: limits.app },
    {
      name: `${workerName}-maintenance`,
      database: maintenance,
      connectionLimit: limits.maintenance,
    },
  ] as const;
  // Cloudflare never tells a password, so this remembers which one the connections have.
  const madeFrom = createHash("sha256")
    .update(wanted.map(({ database }) => database.href).join("\n"))
    .digest("hex");
  const isPasswordKnown = settings.STAGING_HYPERDRIVE_MADE_FROM === madeFrom;
  const made = [];
  for (const connection of wanted) {
    const result = await ensureConnection(
      cloudflare,
      connection,
      authority,
      isPasswordKnown,
    );
    console.log(`Connection ${connection.name}: ${result.did}.`);
    made.push(result.id);
  }
  save({
    STAGING_HYPERDRIVE_ID: made[0] ?? "",
    STAGING_HYPERDRIVE_MAINTENANCE_ID: made[1] ?? "",
    STAGING_HYPERDRIVE_MADE_FROM: madeFrom,
  });
}

const maxConnections = (database: URL) =>
  connected(database, async (client) => {
    const { rows } = await client.query<{ count: number }>(
      "select current_setting('max_connections')::int as count",
    );
    return rows[0]?.count ?? 0;
  });

/**
 * How many connections Cloudflare may hold. The jobs need few beside the requests, and some
 * stay free for the provider and for these commands. Cloudflare takes nothing below 5.
 */
export function connectionLimits(count: number) {
  const share = (part: number, most: number) =>
    Math.max(5, Math.min(most, Math.floor(count * part)));
  return { app: share(0.5, 60), maintenance: share(0.2, 20) };
}

async function untilHealthy(
  address: string,
  request: typeof fetch,
  pause: Outside["pause"],
): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await request(`${address}/health`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) return;
    } catch {
      // A new address takes a moment to be known everywhere.
    }
    await pause(5000);
  }
  throw new Error("It was deployed, and does not answer after five minutes.");
}

/** A connection that was made a moment ago may refuse its first requests. */
async function patiently<Result>(
  work: () => Promise<Result>,
  pause: Outside["pause"],
): Promise<Result> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      if (attempt === 6) throw error;
      await pause(5000);
    }
  }
}

async function maySignIn(address: string, password: string, request: typeof fetch) {
  const client = createApiClient({
    fetch: (path, init) =>
      request(new URL(String(path), address), {
        ...init,
        headers: {
          ...Object.fromEntries(new Headers(init?.headers)),
          Origin: address,
        },
      }),
    organizationId: () => null,
  });
  try {
    await client.auth(auth.signIn, { email: sampleOwner, password });
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.code === "AUTHENTICATION_FAILED") return false;
    throw error;
  }
}

/** The certificate at the root of the database's own, as this computer has just verified it. */
export function readRootCertificate(database: URL): Promise<string> {
  return connected(database, async (client) => {
    const { stream } = (client as pg.Client & { connection: { stream: TLSSocket } })
      .connection;
    return rootOf(stream.getPeerCertificate(true));
  });
}

/**
 * The first trusted root on the way up. The way may go on from there, because a newer root is
 * often signed by an older one too.
 */
export function rootOf(
  certificate: DetailedPeerCertificate,
  trusted = rootCertificates,
): string {
  const roots = trusted.map((text) => new X509Certificate(text));
  const seen = new Set<DetailedPeerCertificate>();
  for (let next = certificate; next && !seen.has(next); next = next.issuerCertificate) {
    seen.add(next);
    const signed = new X509Certificate(next.raw);
    const root = roots.find(
      ({ subject, publicKey }) => subject === signed.issuer && signed.verify(publicKey),
    );
    if (root) return root.toString();
  }
  throw new Error("The database's certificate comes from nobody this computer knows.");
}

if (process.argv[1] === import.meta.filename) {
  guardOutput();
  await main(async () => {
    const { values } = parseArgs({ options: { account: { type: "string" } } });
    hideValue(values.account ?? "", "account");
    const { ask, close } = openTerminal();
    try {
      await setUp(outside, ask, values);
    } finally {
      close();
    }
  });
}
