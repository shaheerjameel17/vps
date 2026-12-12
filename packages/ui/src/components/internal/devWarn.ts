// Internal development-only warning helper (Linear PLT-115, audit A-25).
declare const process: { env: { NODE_ENV?: string } };

const seenWarnings = new Set<string>();

function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}

/** Logs a warning in non-production environments. */
export function devWarn(message: string): void {
  if (!isDevelopment()) return;
  console.warn(message);
}

/** Logs a warning once per `key` in non-production environments. */
export function devWarnOnce(key: string, message: string): void {
  if (seenWarnings.has(key) || !isDevelopment()) return;
  seenWarnings.add(key);
  console.warn(message);
}
