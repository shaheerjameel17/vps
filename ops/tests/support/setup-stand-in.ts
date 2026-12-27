// `pnpm staging:setup` with a stand-in for Wrangler, Cloudflare's API and the deployed product
// (PLT-2). Everything else is real: the questions, the output, the settings file and the
// database. What the account holds is kept in a file, so that a second run finds it again.
import { scryptSync } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import typescript from "typescript";
import { isLoopback } from "@vps/server-platform/kernel";
import { main } from "../../run";
import { connected } from "../../staging/addresses";
import type { Wrangler } from "../../staging/cloudflare";
import { guardOutput, settingsPath } from "../../staging/settings";
import { setUp } from "../../staging/setup";
import { openTerminal } from "../../staging/terminal";

type Config = {
  id: string;
  name: string;
  origin: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
  caching: { disabled: boolean };
  mtls: { ca_certificate_id: string; sslmode: string };
  origin_connection_limit: number;
};
export type Account = {
  isSignedIn: boolean;
  accounts: { id: string; name: string }[];
  subdomain: string;
  certificates: { id: string; name: string; isEnabled: boolean }[];
  connections: Config[];
  worker: { hasItself: boolean; crons: string[]; secrets: Record<string, string> } | null;
  /** Every change that was asked for, and every line that Wrangler was called with. */
  changes: string[];
  commands: string[];
};

const { STAND_IN_ACCOUNT: file = "", STAND_IN_FAILS: failing = "" } = process.env;
const account = JSON.parse(readFileSync(file, "utf8")) as Account;
const keep = () => writeFileSync(file, JSON.stringify(account));
const token = "a-token-of-the-stand-in-for-cloudflare";
const id = (number: number) => String(number).padStart(32, "c");

const wrangler: Wrangler = (args) => {
  account.commands.push(args.join(" "));
  const answer = (isOk: boolean, output: unknown, errors = "") => {
    keep();
    return { isOk, output: JSON.stringify(output), errors };
  };
  const [command, second] = args;
  if (command === "whoami") {
    if (!account.isSignedIn) return answer(false, { loggedIn: false });
    const { accounts } = account;
    return answer(true, { loggedIn: true, email: "founder@example.com", accounts });
  }
  if (command === "login") {
    account.isSignedIn = failing !== "sign-in";
    return answer(account.isSignedIn, "");
  }
  if (command === "auth" && second === "token") {
    return answer(true, { type: "oauth", token });
  }
  if (command !== "deploy") throw new Error(`The stand-in does not know ${command}.`);

  const value = (name: string) => args[args.indexOf(name) + 1] ?? "";
  const { config } = typescript.parseConfigFileTextToJson(
    "",
    readFileSync(value("--config"), "utf8"),
  ) as {
    config: {
      triggers: { crons: string[] };
      env: { staging: { services?: unknown[]; triggers?: { crons: string[] } } };
    };
  };
  const { staging } = config.env;
  const hasItself = (staging.services ?? []).length > 0;
  const secrets = JSON.parse(readFileSync(value("--secrets-file"), "utf8")) as Record<
    string,
    string
  >;
  const isFirst = account.worker === null;
  if (failing === (isFirst ? "first deploy" : "deploy")) {
    // Wrangler says a lot when it fails, and all of it is private.
    const all = { account: account.accounts, secrets, connections: account.connections };
    return answer(false, all, `https://vps-staging.${account.subdomain}.workers.dev`);
  }
  if (isFirst && hasItself) return answer(false, "", "Could not find vps-staging.");
  account.worker = {
    hasItself,
    crons: (staging.triggers ?? config.triggers).crons,
    secrets,
  };
  account.changes.push(isFirst ? "first deploy" : "deploy");
  return answer(true, account.connections);
};

/** Cloudflare tries a connection before it accepts one. */
async function tries({ origin }: Pick<Config, "origin">): Promise<void> {
  const url = new URL(`postgres://${origin.host}:${origin.port}/${origin.database}`);
  Object.assign(url, { username: origin.user, password: origin.password });
  await connected(url, async () => undefined);
}

async function api(method: string, path: string, body: unknown): Promise<unknown> {
  const refuse = (code: number, message: string) => ({ code, message });
  const call = `${method} ${path}`;
  if (method !== "GET") account.changes.push(call);
  if (call === "GET /workers/subdomain") {
    if (failing === "subdomain") throw refuse(10_007, "This account has none.");
    return { subdomain: account.subdomain };
  }
  if (call === "GET /workers/scripts") {
    return [{ id: "another-worker" }, ...(account.worker ? [{ id: "vps-staging" }] : [])];
  }
  if (call.startsWith("GET /mtls_certificates?name=")) return account.certificates;
  if (call === "POST /mtls_certificates") {
    const { name } = body as { name: string };
    const certificate = { id: `certificate-${name}`, name, isEnabled: false };
    account.certificates.push(certificate);
    return certificate;
  }
  if (call === "POST /hyperdrive/mtls/bind") {
    if (failing === "certificate") return { binding_status: "pending_deployment" };
    const { mtls_certificate_id: wanted } = body as { mtls_certificate_id: string };
    const found = account.certificates.find((certificate) => certificate.id === wanted);
    if (!found) throw refuse(2000, "No such certificate.");
    const wasEnabled = found.isEnabled;
    found.isEnabled = true;
    return { binding_status: wasEnabled ? "active" : "pending_deployment" };
  }
  if (call === "GET /hyperdrive/configs") {
    // Cloudflare never tells a password.
    return account.connections.map(({ origin, ...config }) => {
      const { host, port, database, user } = origin;
      return { ...config, origin: { host, port, database, user } };
    });
  }
  if (path.startsWith("/hyperdrive/configs")) {
    const config = body as Omit<Config, "id">;
    const { host, password } = config.origin;
    if (failing === config.name) {
      throw refuse(2009, `Cannot reach ${host} with the password ${password}`);
    }
    if (!account.certificates.some(({ isEnabled }) => isEnabled)) {
      throw refuse(2010, "The certificate is not enabled.");
    }
    await tries(config);
    const existing = account.connections.find((known) => path.endsWith(known.id));
    if (existing) return Object.assign(existing, config);
    const made = { ...config, id: id(account.connections.length + 1) };
    account.connections.push(made);
    return made;
  }
  throw refuse(7003, `Unknown: ${call}`);
}

/** The deployed product: it answers, and checks a password as the application's role. */
async function product(url: URL, body: string): Promise<Response> {
  if (failing === "health" || !account.worker?.hasItself) {
    return new Response("There is nothing here yet", { status: 404 });
  }
  if (url.pathname === "/health") return Response.json({ status: "ok" });
  const { email, password } = JSON.parse(body) as { email: string; password: string };
  const [connection] = account.connections;
  if (!connection) throw new Error("The product has no database.");
  const { origin } = connection;
  const database = new URL(`postgres://${origin.host}:${origin.port}/${origin.database}`);
  Object.assign(database, { username: origin.user, password: origin.password });
  const stored = await connected(database, async (client) => {
    const { rows } = await client.query<{ password: string }>(
      `select a.password from identity.auth_account a
       join identity.auth_user u on u.id = a.user_id where u.email = $1`,
      [email],
    );
    return rows[0]?.password ?? "";
  });
  const [salt = "", hash] = stored.split(":");
  const options = { N: 16_384, r: 16, p: 1, maxmem: 64 * 1024 * 1024 };
  if (scryptSync(password, salt, 64, options).toString("hex") === hash) {
    return Response.json({ twoFactorRedirect: false });
  }
  const error = {
    code: "AUTHENTICATION_FAILED",
    message: "No.",
    details: {},
    correlationId: "stand-in",
  };
  return Response.json({ error }, { status: 401 });
}

const request: typeof fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const body = typeof init?.body === "string" ? init.body : "";
  if (url.hostname !== "api.cloudflare.com") return product(url, body);
  const headers = new Headers(init?.headers);
  if (headers.get("Authorization") !== `Bearer ${token}`) {
    throw new Error("The stand-in was asked without a sign-in.");
  }
  const path = url.pathname.replace(/^\/client\/v4\/accounts\/[^/]+/, "") + url.search;
  try {
    const result = await api(init?.method ?? "GET", path, body ? JSON.parse(body) : null);
    return Response.json({ success: true, errors: [], result });
  } catch (error) {
    if (error instanceof Error) throw error;
    return Response.json({ success: false, errors: [error] }, { status: 400 });
  } finally {
    keep();
  }
};

guardOutput();
await main(async () => {
  const { ask, close } = openTerminal();
  const folder = dirname(settingsPath());
  try {
    await setUp(
      {
        wrangler,
        request,
        build: () => undefined,
        rootCertificate: async ({ hostname }) => {
          if (!isLoopback(hostname)) throw new Error("The stand-in is for this machine.");
          return "a public certificate";
        },
        pause: async () => undefined,
      },
      async (question, options) => {
        const answer = await ask(question, options);
        // Step c writes the file. Here it finds the folder closed.
        if (failing === "settings") chmodSync(folder, 0o500);
        return answer;
      },
      process.env.STAND_IN_CHOICE ? { account: process.env.STAND_IN_CHOICE } : {},
    );
  } finally {
    if (existsSync(folder)) chmodSync(folder, 0o700);
    close();
  }
});
