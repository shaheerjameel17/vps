import { z } from "zod";

/** ENG-001 §5: configuration is validated once, at start, and a bad value stops the start. */
const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export const isLoopback = (host: string): boolean => loopbackHosts.has(host);

const postgresUrl = z.string().refine((value) => {
  const url = parseUrl(value);
  return url !== null && /^postgres(ql)?:$/.test(url.protocol) && url.pathname.length > 1;
}, "must be a postgres:// URL that names a database");

const httpOrigin = z.string().refine((value) => {
  const url = parseUrl(value);
  return url !== null && /^https?:$/.test(url.protocol) && url.origin === value;
}, "must be an http(s) origin without a path");

const optionalText = z
  .string()
  .optional()
  .transform((value) => (value === "" ? undefined : value));

const environmentSchema = z.object({
  VPS_ENV: z.enum(["local", "test", "staging", "production"]),
  VPS_BASE_URL: httpOrigin,
  DATABASE_URL: postgresUrl,
  DATABASE_MAINTENANCE_URL: postgresUrl,
  /** The mail catcher of this machine. */
  MAIL_HTTP_URL: optionalText.pipe(httpOrigin.optional()),
  /** The binding of the host's own mail service. Only whether it is there counts here. */
  EMAIL: z.unknown().optional(),
  /** Needed wherever mail goes out. */
  MAIL_FROM: optionalText.pipe(z.email().optional()),
  MAIL_ALLOWED_RECIPIENTS: optionalText,
  AUTH_SECRET: z.string().min(32),
  JOBS_SECRET: z.string().min(32),
  SIGN_UP_OPEN: z.enum(["true", "false"]).optional(),
  GOOGLE_CLIENT_ID: optionalText,
  GOOGLE_CLIENT_SECRET: optionalText,
  MICROSOFT_CLIENT_ID: optionalText,
  MICROSOFT_CLIENT_SECRET: optionalText,
});

export type DeploymentMode = z.infer<typeof environmentSchema>["VPS_ENV"];
export type OAuthClient = { clientId: string; clientSecret: string };

export type MailConfig = {
  from: string;
  /** The mail catcher, or null for the host's mail service. */
  catcherUrl: string | null;
  /** Null is everybody: on production, and where the catcher keeps every mail. */
  allowedRecipients: readonly string[] | null;
};

export type Config = {
  mode: DeploymentMode;
  baseUrl: string;
  databaseUrl: string;
  maintenanceDatabaseUrl: string;
  /** Null on a staging that has no mail route: every mail is dropped (PLT-2). */
  mail: MailConfig | null;
  authSecret: string;
  /** Opens the address that runs the jobs (PLT-174). */
  jobsSecret: string;
  isSignUpOpen: boolean;
  google: OAuthClient | undefined;
  microsoft: OAuthClient | undefined;
};

export class ConfigError extends Error {
  override name = "ConfigError";
}

/** The message names the settings at fault and never repeats their values. */
export function parseConfig(env: Record<string, unknown>): Config {
  const parsed = environmentSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new ConfigError(`Invalid configuration. ${problems.join("; ")}`);
  }
  const value = parsed.data;
  assertDatabaseHostAllowed(value.VPS_ENV, value.DATABASE_URL);
  assertDatabaseHostAllowed(value.VPS_ENV, value.DATABASE_MAINTENANCE_URL);
  const isDevelopment = value.VPS_ENV === "local" || value.VPS_ENV === "test";
  if (!isDevelopment && !value.VPS_BASE_URL.startsWith("https://")) {
    throw new ConfigError("Invalid configuration. VPS_BASE_URL: must use https");
  }
  // The example value is public, so whoever knows it could sign cookies.
  for (const name of ["AUTH_SECRET", "JOBS_SECRET"] as const) {
    if (!isDevelopment && value[name].startsWith("local-only")) {
      throw new ConfigError(`Invalid configuration. ${name}: is the example value`);
    }
  }
  return {
    mode: value.VPS_ENV,
    baseUrl: value.VPS_BASE_URL,
    databaseUrl: value.DATABASE_URL,
    maintenanceDatabaseUrl: value.DATABASE_MAINTENANCE_URL,
    mail: mailConfig(value, isDevelopment),
    authSecret: value.AUTH_SECRET,
    jobsSecret: value.JOBS_SECRET,
    // Closed unless it is opened (PLT-161); local and test runs are open by default.
    isSignUpOpen: value.SIGN_UP_OPEN ? value.SIGN_UP_OPEN === "true" : isDevelopment,
    google: oauthClient("GOOGLE", value.GOOGLE_CLIENT_ID, value.GOOGLE_CLIENT_SECRET),
    microsoft: oauthClient(
      "MICROSOFT",
      value.MICROSOFT_CLIENT_ID,
      value.MICROSOFT_CLIENT_SECRET,
    ),
  };
}

/** One way out for mail, never two. None at all is for staging only, which has no domain yet. */
function mailConfig(
  value: z.infer<typeof environmentSchema>,
  isDevelopment: boolean,
): MailConfig | null {
  const refuse = (problem: string) =>
    new ConfigError(`Invalid configuration. ${problem}`);
  const catcherUrl = value.MAIL_HTTP_URL ?? null;
  const hasRoute = catcherUrl !== null || value.EMAIL !== undefined;
  if (!hasRoute && value.VPS_ENV === "staging") return null;
  if ((catcherUrl === null) === (value.EMAIL === undefined)) {
    throw refuse("Set exactly one mail route: MAIL_HTTP_URL or the binding EMAIL");
  }
  if (catcherUrl !== null && !isDevelopment) {
    throw refuse("MAIL_HTTP_URL: the mail catcher is for this machine only");
  }
  const from = value.MAIL_FROM;
  if (from === undefined) throw refuse("MAIL_FROM: is missing");
  const mayReachAnybody = catcherUrl !== null || value.VPS_ENV === "production";
  if (mayReachAnybody) {
    return { from, catcherUrl, allowedRecipients: null };
  }
  const allowed = z
    .array(z.email())
    .min(1)
    .safeParse(
      value.MAIL_ALLOWED_RECIPIENTS?.split(",").map((address) =>
        address.trim().toLowerCase(),
      ),
    );
  if (!allowed.success) {
    throw refuse("MAIL_ALLOWED_RECIPIENTS: name email addresses, with commas between");
  }
  return { from, catcherUrl, allowedRecipients: allowed.data };
}

/**
 * ENG-001 §5: outside production, refuse a database host that could be production. Local and
 * test runs may use this machine only.
 */
export function assertDatabaseHostAllowed(
  mode: DeploymentMode,
  databaseUrl: string,
): void {
  const host = parseUrl(databaseUrl)?.hostname ?? "";
  // Inside a Worker the real host is hidden behind Hyperdrive. `pnpm dev` checks it before
  // it starts the Worker, and staging gets its database from its own configuration.
  if (host.endsWith(".hyperdrive.local")) return;
  const isDevelopment = mode === "local" || mode === "test";
  const isRefused = isDevelopment
    ? !isLoopback(host)
    : mode === "staging" && /(^|[.-])(prod|production|live)([.-]|$)/i.test(host);
  if (isRefused) {
    throw new ConfigError(
      `Refusing to start: the database host is not allowed when VPS_ENV is "${mode}" (ENG-001 §5).`,
    );
  }
}

function oauthClient(
  name: string,
  clientId: string | undefined,
  clientSecret: string | undefined,
): OAuthClient | undefined {
  if (clientId && clientSecret) return { clientId, clientSecret };
  if (clientId || clientSecret) {
    throw new ConfigError(
      `Invalid configuration. ${name}_CLIENT_ID and ${name}_CLIENT_SECRET go together`,
    );
  }
  return undefined;
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}
