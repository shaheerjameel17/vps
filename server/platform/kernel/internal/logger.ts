import { sha256 } from "./ids";

type LogValue = string | number | boolean | null | undefined;

/** One structured line (ARC-008 §6). Never a name, email, token or message text. */
export type LogEntry = { event: string } & Record<string, LogValue>;

export interface Logger {
  info(entry: LogEntry): void;
  error(entry: LogEntry): void;
}

export const consoleLogger: Logger = {
  info: (entry) => console.log(JSON.stringify({ level: "info", ...entry })),
  error: (entry) => console.error(JSON.stringify({ level: "error", ...entry })),
};

/** The same person has the same value on every line, and the value cannot be looked up. */
export function hashActor(userId: string): string {
  return sha256(`actor:${userId}`).slice(0, 16);
}

/** Where an error comes from, without its message: that may repeat a value it was given. */
export function describeError(error: unknown): Record<string, LogValue> {
  if (!(error instanceof Error)) return { error: typeof error };
  const { code, constraint } = error as { code?: unknown; constraint?: unknown };
  const frames = (error.stack ?? "").split("\n").filter((line) => /^\s+at /.test(line));
  return {
    error: error.name,
    code: typeof code === "string" ? code : undefined,
    constraint: typeof constraint === "string" ? constraint : undefined,
    at: frames
      .slice(0, 5)
      .map((line) => line.trim())
      .join(" | "),
  };
}
