import { spawnSync } from "node:child_process";
import { repositoryRoot } from "./environment";

/** Runs a command with its output shown, and stops the script when it fails. */
export function run(
  command: string,
  args: string[],
  options: { cwd?: string } = {},
): void {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? repositoryRoot,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args[0] ?? ""} failed with status ${result.status}.`);
  }
}

/** Runs a command and returns its output. */
export function read(
  command: string,
  args: string[],
  options: { cwd?: string; /** Keep the output as it is. */ raw?: boolean } = {},
): string {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? repositoryRoot,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || `${command} failed.`);
  return options.raw ? result.stdout : result.stdout.trim();
}

/** Prints an expected failure as one line, without a stack trace. */
export async function main(script: () => Promise<void> | void): Promise<void> {
  try {
    await script();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
