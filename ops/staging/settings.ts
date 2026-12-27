// The values of the staging environment that later commands need (PLT-2). They live outside the
// repository, in a file that only its owner can read. The administrator's address is never here.
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { parseEnv } from "node:util";
import { isLoopback } from "@vps/server-platform/kernel";

const names = [
  "STAGING_ACCOUNT_ID",
  "STAGING_HOST",
  "STAGING_DATABASE_OWNER_URL",
  "STAGING_DATABASE_URL",
  "STAGING_DATABASE_MAINTENANCE_URL",
  /** Set once the database was prepared and checked. */
  "STAGING_DATABASE_READY",
  "STAGING_HYPERDRIVE_ID",
  "STAGING_HYPERDRIVE_MAINTENANCE_ID",
  /** What the two connections were made from, as a hash. */
  "STAGING_HYPERDRIVE_MADE_FROM",
  "STAGING_AUTH_SECRET",
  "STAGING_JOBS_SECRET",
  "STAGING_SAMPLE_PASSWORD",
] as const;
export type SettingName = (typeof names)[number];
export type Settings = Partial<Record<SettingName, string>>;

/** A function, so that a test can give the process another home. */
export const settingsPath = () => join(homedir(), ".config/vulto/staging.env");

export function readSettings(): Settings {
  const path = settingsPath();
  if (!existsSync(path)) return {};
  if (statSync(path).mode & 0o077) {
    throw new Error(
      `Other people on this computer may read ${path}. Close it with: chmod 600 ${path}`,
    );
  }
  const values = parseEnv(readFileSync(path, "utf8"));
  const settings: Settings = {};
  for (const name of names) if (values[name]) settings[name] = values[name];
  return settings;
}

/** Adds these to the file. It is replaced in one step, so it is never half written. */
export function saveSettings(changes: Settings): Settings {
  const settings = { ...readSettings(), ...changes };
  const path = settingsPath();
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const lines = names.flatMap((name) => {
    const value = settings[name];
    if (!value) return [];
    if (/["\\\n]/.test(value)) throw new Error(`${name} cannot be stored.`);
    return [`${name}="${value}"`];
  });
  const text = `# Written by pnpm staging:setup. It opens staging: never share it or copy it.\n${lines.join("\n")}\n`;
  writeFileSync(`${path}.new`, text, { mode: 0o600 });
  chmodSync(`${path}.new`, 0o600);
  renameSync(`${path}.new`, path);
  return settings;
}

/** The environment of a staging command: what is set there wins over the file. */
export function stagingEnvironment(): Record<string, string | undefined> {
  const environment = { ...readSettings(), ...definedOnly(process.env) };
  keepPrivate(environment);
  return environment;
}
const definedOnly = (env: NodeJS.ProcessEnv) =>
  Object.fromEntries(Object.entries(env).filter(([, value]) => value));

// What no output may show, and what stands there instead.
const privateValues = new Map<string, string>();
const patterns: [RegExp, string][] = [
  [/(https?:\/\/)?[\w-]+(\.[\w-]+)*\.workers\.dev/gi, "<staging address>"],
  [/[\w-]+(\.[\w-]+)*\.psdb\.cloud/gi, "<database host>"],
  [/postgres(ql)?:\/\/[^\s"']*@[^\s"']+/gi, "<database address>"],
  [/\b[0-9a-f]{32}\b/gi, "<id>"],
];

export function hideValue(value: string, label: string): void {
  // Something shorter would also stand in ordinary words.
  if (value.length >= 6) privateValues.set(value, `<${label}>`);
}

export function hideAddress(address: string): void {
  if (!URL.canParse(address)) return;
  hideValue(address, "database address");
  const { hostname, username, password } = new URL(address);
  if (!isLoopback(hostname)) hideValue(hostname, "database host");
  hideValue(password, "password");
  hideValue(decodeURIComponent(password), "password");
  // PlanetScale puts the id of the branch behind the name of a role.
  hideValue(decodeURIComponent(username).split(".")[1] ?? "", "branch");
}

export function keepPrivate(settings: Record<string, string | undefined>): void {
  for (const name of [...names, "STAGING_DATABASE_ADMIN_URL"]) {
    const value = settings[name];
    if (!value || name === "STAGING_DATABASE_READY") continue;
    if (name.endsWith("_URL")) hideAddress(value);
    else hideValue(value, name === "STAGING_HOST" ? "staging address" : "secret");
  }
}

export function hidden(text: string): string {
  let result = text;
  const known = [...privateValues].toSorted(([a], [b]) => b.length - a.length);
  for (const [value, label] of known) result = result.replaceAll(value, label);
  for (const [pattern, label] of patterns) result = result.replace(pattern, label);
  return result;
}

const write = process.stdout.write.bind(process.stdout);

/** From here on, everything that this process prints goes through `hidden`. */
export function guardOutput(): void {
  for (const stream of [process.stdout, process.stderr]) {
    const original = stream.write.bind(stream) as (...input: unknown[]) => boolean;
    stream.write = ((chunk: string | Uint8Array, ...rest: unknown[]) =>
      original(hidden(Buffer.from(chunk as string).toString()), ...rest)) as never;
  }
}

/** The one way around the guard: the last lines of `staging:setup`, for its reader's eyes. */
export function reveal(text: string): void {
  write(`${text}\n`);
}
