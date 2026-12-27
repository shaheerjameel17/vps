// Small helpers that the command handlers of every VPS module need in the same form.
import { AppError, violates, type AuditChanges } from "@vps/server-platform/kernel";

/**
 * Creates a record under the id the client chose. A taken id gives the same answer whoever
 * owns the record, so it tells nothing about another company.
 */
export async function createWithId<Result>(
  write: Promise<Result>,
  { table, field }: { table: string; field: string },
): Promise<Result> {
  try {
    return await write;
  } catch (error) {
    if (!violates(error, `${table}_pkey`)) throw error;
    throw new AppError("VALIDATION_FAILED", {
      issues: [{ path: field, message: "This id is in use. Make a new one." }],
    });
  }
}

/** Refuses an edit of an older version, with the record as it is now (DOM-010 §5). */
export function requireVersion<Row extends { version: number }>(
  current: Row,
  version: number,
): void {
  if (current.version !== version) throw new AppError("VERSION_CONFLICT", { current });
}

/** Which fields changed, for the audit. Personal values are left out: only that they changed. */
export const markChanged = (fields: Record<string, unknown>): AuditChanges =>
  Object.fromEntries(
    Object.entries(fields)
      .filter(([, value]) => value !== undefined)
      .map(([name]) => [name, true as const]),
  );
