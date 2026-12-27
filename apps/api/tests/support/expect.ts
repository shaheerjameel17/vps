import { ApiError } from "@vps/api-client";
import type { ErrorCode } from "@vps/contracts";
import { expect } from "vitest";
import type { Product } from "./product";

/** The request is refused with this code of the contracts. */
export async function refuses(
  work: Promise<unknown>,
  code: ErrorCode,
  details?: Record<string, unknown>,
): Promise<ApiError> {
  const error = await work.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ code, ...(details ? { details } : {}) });
  return error as ApiError;
}

/**
 * ARC-008 §6: nothing went wrong unnoticed, and neither the log nor the audit names anybody.
 * ARC-003 §5: no command or query took more than 15 statements.
 */
export async function expectQuietLogs(product: Product): Promise<void> {
  await product.settled();
  const audit = await product.database.query("admin", "select * from audit.audit_event");
  const text = JSON.stringify([product.lines, audit]);
  expect(product.lines.length).toBeGreaterThan(20);
  expect(audit.length).toBeGreaterThan(5);
  expect(text).not.toMatch(/example\.com|Contractor|Invited Person|Test Person|New Name/);
  const failures = product.lines.filter(
    ({ event }) => event !== "request" && event !== "job.done",
  );
  expect(failures).toEqual([]);
  const heavy = product.lines.filter(
    ({ event, statements }) => event === "request" && Number(statements) > 15,
  );
  expect(heavy.map(({ route, statements }) => `${route}: ${statements}`)).toEqual([]);
}
