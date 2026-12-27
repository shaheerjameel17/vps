// The environment of the repository scripts: this checkout's .env.local (ENG-001 §5).
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { assertDatabaseHostAllowed } from "@vps/server-platform/kernel";

export const repositoryRoot = join(import.meta.dirname, "..");

export type DatabaseUrls = {
  admin: string;
  owner: string;
  app: string;
  maintenance: string;
};

export function envPath(root = repositoryRoot): string {
  return join(root, ".env.local");
}

/** The real environment wins, then .env.local, then the example's local values (CI). */
export function readEnvironment(root = repositoryRoot): Record<string, string> {
  const example = parseEnv(readFileSync(join(root, ".env.example"), "utf8"));
  const local = existsSync(envPath(root))
    ? parseEnv(readFileSync(envPath(root), "utf8"))
    : {};
  const merged: Record<string, string> = {};
  for (const [name, value] of Object.entries({ ...example, ...local })) {
    merged[name] = process.env[name] ?? value ?? "";
  }
  return merged;
}

export function databaseUrls(env = readEnvironment()): DatabaseUrls {
  const read = (name: string) => {
    const value = env[name];
    if (!value) throw new Error(`${name} is missing (see .env.example).`);
    // These scripts create, reset and drop databases, so they work on this machine only.
    assertDatabaseHostAllowed("local", value);
    return value;
  };
  return {
    admin: read("DATABASE_ADMIN_URL"),
    owner: read("DATABASE_OWNER_URL"),
    app: read("DATABASE_URL"),
    maintenance: read("DATABASE_MAINTENANCE_URL"),
  };
}

export function withDatabase(url: string, name: string): string {
  const next = new URL(url);
  next.pathname = `/${name}`;
  return next.href;
}

export function databaseName(url: string): string {
  return decodeURIComponent(new URL(url).pathname.slice(1));
}

/** The values that differ between two checkouts on one machine. */
export function environmentFor(options: { database: string; port: number }) {
  return {
    VPS_BASE_URL: `http://localhost:${options.port}`,
    VPS_INSPECTOR_PORT: String(options.port + 1),
    database: options.database,
  };
}

export function writeEnvironmentFile(
  root: string,
  options: { database: string; port: number; worktree?: string },
): void {
  const values = environmentFor(options);
  let text = readFileSync(join(root, ".env.example"), "utf8");
  const set = (name: string, value: string) => {
    const line = new RegExp(`^${name}=.*$`, "m");
    if (!line.test(text)) throw new Error(`${name} is missing from .env.example.`);
    text = text.replace(line, () => `${name}=${value}`);
  };
  const example = parseEnv(text);
  for (const name of ["DATABASE_URL", "DATABASE_MAINTENANCE_URL", "DATABASE_OWNER_URL"]) {
    set(name, withDatabase(example[name] ?? "", options.database));
  }
  set("VPS_BASE_URL", values.VPS_BASE_URL);
  set("VPS_INSPECTOR_PORT", values.VPS_INSPECTOR_PORT);
  set("AUTH_SECRET", randomBytes(32).toString("hex"));
  set("JOBS_SECRET", randomBytes(32).toString("hex"));
  if (options.worktree) {
    text += `\n# Written by pnpm wt:new. pnpm wt:rm removes only a worktree that has this line.\nVPS_WORKTREE=${options.worktree}\n`;
  }
  writeFileSync(envPath(root), text, { mode: 0o600 });
}
