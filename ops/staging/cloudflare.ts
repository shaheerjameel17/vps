// What the staging commands do in the Cloudflare account (PLT-2): through Wrangler, and through
// Cloudflare's API wherever Wrangler would want a password on its command line, which every
// program on the computer can read. They touch what is named here and nothing else.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { repositoryRoot } from "../environment";
import { hideValue } from "./settings";

export const workerName = "vps-staging";
const api = join(repositoryRoot, "apps/api");

export type WranglerResult = { isOk: boolean; output: string; errors: string };
export type Wrangler = (
  args: string[],
  options?: { accountId?: string | undefined; isInteractive?: boolean },
) => WranglerResult;

export function wranglerEnvironment(accountId?: string): NodeJS.ProcessEnv {
  return {
    ...process.env,
    // The person's own sign-in counts, not a token that is there for something else.
    CLOUDFLARE_API_TOKEN: undefined,
    CLOUDFLARE_API_KEY: undefined,
    CLOUDFLARE_EMAIL: undefined,
    ...(accountId ? { CLOUDFLARE_ACCOUNT_ID: accountId } : {}),
    WRANGLER_SEND_METRICS: "false",
    // Its log files would keep the account and the address of staging.
    WRANGLER_WRITE_LOGS: "false",
    WRANGLER_NO_SKILLS_UPDATE_PROMPTS: "true",
  };
}
export const wranglerPath = join(api, "node_modules/wrangler/bin/wrangler.js");

/** Its output is read and not shown, because it names the account, addresses and ids. */
export const runWrangler: Wrangler = (args, { accountId, isInteractive } = {}) => {
  const result = spawnSync(process.execPath, [wranglerPath, ...args], {
    cwd: api,
    encoding: "utf8",
    env: wranglerEnvironment(accountId),
    stdio: isInteractive ? "inherit" : ["ignore", "pipe", "pipe"],
  });
  if (result.error) throw result.error;
  const { status, stdout, stderr } = result;
  return { isOk: status === 0, output: stdout ?? "", errors: stderr ?? "" };
};

type Account = { id: string; name: string };

/** Signs in if needed, and picks the account. Never says the name of one. */
export function signIn(
  wrangler: Wrangler,
  choice: { name?: string | undefined; id?: string | undefined },
): Account {
  const ask = (): { email?: string; accounts: Account[] } | null => {
    const { isOk, output } = wrangler(["whoami", "--json"]);
    const answer = parseJson(output) as
      { loggedIn?: boolean; email?: string; accounts?: Account[] } | undefined;
    if (isOk && answer?.accounts) return { ...answer, accounts: answer.accounts };
    if (answer?.loggedIn === false) return null;
    throw new Error("Cloudflare did not answer. Check the internet connection.");
  };
  let user = ask();
  if (!user) {
    console.log(
      "Your browser opens now. Sign in to Cloudflare there and allow Wrangler.",
    );
    wrangler(["login"], { isInteractive: true });
    user = ask();
  }
  if (!user) throw new Error("The sign-in to Cloudflare was not finished.");
  hideValue(user.email ?? "", "email");
  for (const { id, name } of user.accounts) {
    hideValue(id, "account");
    hideValue(name, "account");
  }
  const { accounts } = user;
  const chosen = choice.name
    ? accounts.filter(({ name }) => name === choice.name)
    : accounts.filter(({ id }) => id === choice.id);
  const [account] = chosen.length > 0 || choice.name ? chosen : accounts;
  if (!account) {
    throw new Error(
      choice.name
        ? "This sign-in has no Cloudflare account with that name. The name stands at the top left of the Cloudflare dashboard."
        : "This Cloudflare sign-in has no account. Open dash.cloudflare.com once.",
    );
  }
  if (chosen.length !== 1 && accounts.length > 1) {
    throw new Error(
      'This Cloudflare sign-in opens more than one account, and none is chosen. The name of each stands at the top left of the Cloudflare dashboard. Run: mise exec -- pnpm staging:setup --account "the name"',
    );
  }
  return account;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export class CloudflareError extends Error {
  override name = "CloudflareError";
  constructor(
    readonly codes: number[],
    message: string,
  ) {
    super(message);
  }
}

export type Api = <Result>(
  method: string,
  path: string,
  body?: unknown,
) => Promise<Result>;

/** Cloudflare's API with the sign-in that Wrangler holds, for one account. */
export function createApi(
  wrangler: Wrangler,
  accountId: string,
  request: typeof fetch,
): Api {
  let token = "";
  return async <Result>(method: string, path: string, body?: unknown) => {
    if (!token) {
      const { isOk, output } = wrangler(["auth", "token", "--json"]);
      token = (parseJson(output) as { token?: string } | undefined)?.token ?? "";
      if (!isOk || !token) throw new Error("The sign-in to Cloudflare has ended.");
      hideValue(token, "secret");
    }
    const response = await request(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`,
      {
        method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(60_000),
      },
    );
    const answer = parseJson(await response.text()) as
      | {
          success?: boolean;
          result?: Result;
          errors?: { code: number; message: string }[];
        }
      | undefined;
    if (!response.ok || !answer?.success) {
      const errors = answer?.errors ?? [];
      const reasons = errors
        .map(({ code, message }) => `${message} (${code})`)
        .join("; ");
      throw new CloudflareError(
        errors.map(({ code }) => code),
        `Cloudflare refused it: ${reasons || `status ${response.status}`}.`,
      );
    }
    return answer.result as Result;
  };
}

/** The address that the account gives its Workers for nothing. */
export async function workerHost(cloudflare: Api): Promise<string> {
  try {
    const { subdomain } = await cloudflare<{ subdomain: string }>(
      "GET",
      "/workers/subdomain",
    );
    if (subdomain) {
      hideValue(subdomain, "account");
      return `${workerName}.${subdomain}.workers.dev`;
    }
  } catch (error) {
    if (!(error instanceof CloudflareError) || !error.codes.includes(10_007)) throw error;
  }
  throw new Error(
    "This Cloudflare account has no workers.dev address yet. Open the page Workers & Pages in the Cloudflare dashboard once, which makes one.",
  );
}

export async function hasWorker(cloudflare: Api): Promise<boolean> {
  const scripts = await cloudflare<{ id: string }[]>("GET", "/workers/scripts");
  return scripts.some(({ id }) => id === workerName);
}

type Certificate = { id: string; name?: string; ca?: boolean };

/**
 * `verify-full` needs the public root certificate behind the database's own, uploaded once and
 * then switched on for Hyperdrive. `mayAdd` asks before that entry is made in the account.
 */
export async function databaseAuthority(
  cloudflare: Api,
  rootCertificate: string,
  mayAdd: (name: string) => Promise<boolean>,
  pause: (milliseconds: number) => Promise<unknown>,
): Promise<string> {
  const print = createHash("sha256").update(rootCertificate).digest("hex").slice(0, 8);
  const name = `${workerName}-database-ca-${print}`;
  const known = await cloudflare<Certificate[]>("GET", `/mtls_certificates?name=${name}`);
  let id = known.find((certificate) => certificate.name === name)?.id;
  if (!id) {
    if (!(await mayAdd(name))) {
      throw new Error(
        "Without that certificate Cloudflare cannot check the database's identity, so nothing was connected.",
      );
    }
    const body = { name, certificates: rootCertificate, ca: true };
    ({ id } = await cloudflare<Certificate>("POST", "/mtls_certificates", body));
  }
  // Asking again changes nothing, and tells how far Cloudflare is.
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const { binding_status: status } = await cloudflare<{ binding_status: string }>(
      "POST",
      "/hyperdrive/mtls/bind",
      { mtls_certificate_id: id, enabled: true },
    );
    if (status === "active") return id;
    await pause(5000);
  }
  throw new Error("Cloudflare needs longer than usual to hand out the certificate.");
}

export type Connection = { name: string; database: URL; connectionLimit: number };
type Hyperdrive = {
  id: string;
  name: string;
  origin?: { host?: string; port?: number; database?: string; user?: string };
  caching?: { disabled?: boolean };
  mtls?: { ca_certificate_id?: string; sslmode?: string };
  origin_connection_limit?: number;
};

/** Makes the connection, corrects one of an earlier run, or leaves a right one alone. */
export async function ensureConnection(
  cloudflare: Api,
  { name, database, connectionLimit }: Connection,
  authorityId: string,
  isPasswordKnown: boolean,
): Promise<{ id: string; did: "made" | "corrected" | "kept" }> {
  const origin = {
    scheme: "postgres",
    host: database.hostname,
    port: Number(database.port || 5432),
    database: decodeURIComponent(database.pathname.slice(1)),
    user: decodeURIComponent(database.username),
  };
  const wanted = {
    name,
    origin: { ...origin, password: decodeURIComponent(database.password) },
    // A cached answer would show old rights (ADR-007 §3).
    caching: { disabled: true },
    mtls: { ca_certificate_id: authorityId, sslmode: "verify-full" },
    origin_connection_limit: connectionLimit,
  };
  const all = await cloudflare<Hyperdrive[]>("GET", "/hyperdrive/configs");
  const found = all.find((config) => config.name === name);
  if (!found) {
    const made = await cloudflare<Hyperdrive>("POST", "/hyperdrive/configs", wanted);
    return { id: made.id, did: "made" };
  }
  const isRight =
    isPasswordKnown &&
    found.origin?.host === origin.host &&
    found.origin.port === origin.port &&
    found.origin.database === origin.database &&
    found.origin.user === origin.user &&
    found.caching?.disabled === true &&
    found.mtls?.ca_certificate_id === authorityId &&
    found.mtls.sslmode === "verify-full" &&
    found.origin_connection_limit === connectionLimit;
  if (isRight) return { id: found.id, did: "kept" };
  await cloudflare("PATCH", `/hyperdrive/configs/${found.id}`, wanted);
  return { id: found.id, did: "corrected" };
}
