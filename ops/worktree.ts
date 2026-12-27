// pnpm wt:new | wt:rm: one worktree, database and port range per issue (ENG-001 §4).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseEnv } from "node:util";
import { dropDatabase, withClusterLock } from "./db/admin";
import { databaseUrls, envPath, writeEnvironmentFile } from "./environment";
import { main, read, run } from "./run";

const firstPort = 4100;
const portStep = 10;

export type WorktreePlan = { issue: string; branch: string; database: string };

/** Takes "PLT-8", or the branch name that Linear copies ("plt-8-local-services"). */
export function planWorktree(argument: string | undefined): WorktreePlan {
  const branch = (argument ?? "").toLowerCase();
  const issue = /^[a-z]+-\d+(?=-|$)/.exec(branch)?.[0];
  if (!issue || !/^[a-z0-9-]+$/.test(branch)) {
    throw new Error("Usage: pnpm wt:new <issue-id or Linear branch name>, e.g. PLT-8");
  }
  return { issue, branch, database: `vps_${issue.replace("-", "_")}` };
}

/** The first port range that no checkout uses. The main checkout has the first one. */
export function nextPort(usedPorts: number[]): number {
  let port = firstPort + portStep;
  while (usedPorts.includes(port)) port += portStep;
  return port;
}

function worktrees(): string[] {
  return read("git", ["worktree", "list", "--porcelain"])
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length));
}

function localEnvironment(folder: string): NodeJS.Dict<string> {
  return existsSync(envPath(folder))
    ? parseEnv(readFileSync(envPath(folder), "utf8"))
    : {};
}

function folderFor(issue: string): string {
  const mainCheckout = worktrees()[0];
  if (!mainCheckout) throw new Error("This is not a git checkout.");
  return join(dirname(mainCheckout), "vps-worktrees", issue);
}

function create(argument: string | undefined): void {
  const plan = planWorktree(argument);
  const folder = folderFor(plan.issue);
  if (existsSync(folder)) throw new Error(`${folder} already exists.`);
  run("git", ["fetch", "origin", "main"]);
  const branches = read("git", ["branch", "--list", plan.branch]);
  run("git", [
    "worktree",
    "add",
    ...(branches
      ? [folder, plan.branch]
      : ["--no-track", "-b", plan.branch, folder, "origin/main"]),
  ]);
  const ports = worktrees().map((path) =>
    Number(new URL(localEnvironment(path).VPS_BASE_URL ?? "http://localhost:0").port),
  );
  writeEnvironmentFile(folder, {
    database: plan.database,
    port: nextPort(ports),
    worktree: plan.issue,
  });
  run("pnpm", ["run", "setup"], { cwd: folder });
  console.log(`Worktree ${folder} on branch ${plan.branch}, database ${plan.database}.`);
}

async function remove(argument: string | undefined): Promise<void> {
  const plan = planWorktree(argument);
  const folder = folderFor(plan.issue);
  if (localEnvironment(folder).VPS_WORKTREE !== plan.issue) {
    throw new Error(`${folder} was not made by pnpm wt:new, so it is left alone.`);
  }
  // Git refuses when there are uncommitted changes, and then nothing else happens.
  run("git", ["worktree", "remove", folder]);
  await withClusterLock(databaseUrls().admin, (admin) =>
    dropDatabase(admin, plan.database),
  );
  console.log(
    `Removed ${folder} and database ${plan.database}. Branch ${plan.branch} is kept.`,
  );
}

if (process.argv[1] === import.meta.filename) {
  await main(async () => {
    const [command, argument] = process.argv.slice(2);
    if (command === "new") return create(argument);
    if (command === "rm") return remove(argument);
    throw new Error("Usage: worktree.ts new | rm <issue-id>");
  });
}
