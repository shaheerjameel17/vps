// The live log of the staging Worker, as `wrangler tail` gives it. An event holds the address
// and the headers of its request, so nothing here prints one: only counts and times leave.
import { spawn } from "node:child_process";
import { join } from "node:path";
import { repositoryRoot } from "../environment";
import { workerName, wranglerEnvironment, wranglerPath } from "./cloudflare";

export type WorkerEvent = {
  outcome: string;
  eventTimestamp: number;
  cpuTime?: number;
  wallTime?: number;
  logs: { message: unknown[] }[];
  exceptions: { name: string }[];
  event: {
    cron?: string;
    request?: { url: string; method: string };
    response?: { status: number };
  } | null;
};

/** Cuts the objects out of a stream in which each begins and ends at the start of a line. */
export function createSplitter(onEvent: (event: WorkerEvent) => void) {
  let lines: string[] = [];
  let rest = "";
  return (chunk: string) => {
    const parts = (rest + chunk).split("\n");
    rest = parts.pop() ?? "";
    for (const line of parts) {
      if (line === "{") lines = [];
      lines.push(line);
      if (line === "}") {
        onEvent(JSON.parse(lines.join("\n")) as WorkerEvent);
        lines = [];
      }
    }
  };
}

export const pathOf = ({ event }: WorkerEvent) =>
  event?.request ? new URL(event.request.url).pathname : null;

export async function openLog(accountId: string | undefined) {
  const events: WorkerEvent[] = [];
  const child = spawn(
    process.execPath,
    [wranglerPath, "tail", workerName, "--format", "json"],
    {
      cwd: join(repositoryRoot, "apps/api"),
      env: wranglerEnvironment(accountId),
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let problem = "";
  let hasEnded = false;
  const split = createSplitter((event) => void events.push(event));
  child.stdout.setEncoding("utf8").on("data", split);
  child.stderr.setEncoding("utf8").on("data", (text: string) => (problem += text));
  const ended = new Promise<void>((resolve) => {
    child.on("exit", () => {
      hasEnded = true;
      resolve();
    });
  });
  return {
    events,
    assertOpen: () => {
      if (hasEnded) throw new Error(`The log of the Worker is closed. ${problem}`);
    },
    /** Wrangler then also removes the log from the account. */
    close: async () => {
      if (!hasEnded) child.kill("SIGINT");
      await ended;
    },
  };
}

/** What a log line may hold (ARC-008 §6). Everything else is reported by its name. */
const allowedFields = new Set(
  "level event requestId method route status milliseconds statements organizationId actor error code constraint at table deleted job jobId name version attempt attempts reason correlationId".split(
    " ",
  ),
);

/** Returns what is wrong with the lines, and never the lines themselves. */
export function checkLines(events: readonly WorkerEvent[], names: readonly string[]) {
  const problems = new Set<string>();
  const fields = new Set<string>();
  const kinds = new Set<string>();
  let count = 0;
  const messages = events.flatMap(({ logs }) => logs.flatMap(({ message }) => message));
  for (const message of messages) {
    count += 1;
    const text = typeof message === "string" ? message : JSON.stringify(message);
    let line: Record<string, unknown>;
    try {
      line = JSON.parse(text) as Record<string, unknown>;
    } catch {
      problems.add("a line that is not one of ours");
      continue;
    }
    const kind = String(line.event);
    kinds.add(kind);
    for (const field of Object.keys(line)) {
      fields.add(field);
      if (!allowedFields.has(field)) problems.add(`${kind}: the field ${field}`);
    }
    const words = text.toLowerCase();
    if (text.includes("@")) problems.add(`${kind}: an email address`);
    if (/https?:\/\/|workers\.dev|psdb\.cloud/i.test(text)) {
      problems.add(`${kind}: a web or database address`);
    }
    if (names.some((name) => words.includes(name.toLowerCase()))) {
      problems.add(`${kind}: a name`);
    }
    // A route is the pattern, such as /v1/people/{publicId}.
    if (/\/[^/{}]*\d[^/{}]*(\/|$)/.test(String(line.route ?? "").replace("/v1", ""))) {
      problems.add(`${kind}: a request path with an id`);
    }
  }
  return {
    count,
    kinds: [...kinds].toSorted(),
    fields: [...fields].toSorted(),
    problems: [...problems],
  };
}
