import type { CommandResponse } from "@vps/contracts";
import { sql, type RawBuilder } from "kysely";
import type { DB } from "../db/types";
import type { UnitOfWork } from "./database";
import { AppError } from "./errors";
import { newUuid, sha256 } from "./ids";

export type IdempotencyClaim = { id: string; replay: CommandResponse<unknown> | null };

/**
 * I-CMD-1. The insert makes a twin request wait until this transaction ends: after a commit
 * the twin replays the stored response, after a rollback it runs. Keys belong to the
 * organization, or to the person for a command that has no organization yet.
 */
export async function claimIdempotencyKey(
  unitOfWork: UnitOfWork,
  request: { key: string; command: string; input: unknown },
): Promise<IdempotencyClaim> {
  const { key, command } = request;
  const { userId } = unitOfWork;
  const orgId = unitOfWork.hasOrganization ? unitOfWork.organizationId : null;
  const payloadHash = sha256(canonicalJson([command, userId, request.input]));
  const db = unitOfWork.tables<DB>();
  const id = newUuid();
  const inserted = await db
    .insertInto("kernel.idempotencyKey")
    .values({ id, orgId, userId, key, command, payloadHash })
    .onConflict((conflict) => conflict.doNothing())
    .returning("id")
    .executeTakeFirst();
  if (inserted) return { id, replay: null };
  const stored = await db
    .selectFrom("kernel.idempotencyKey")
    .select(["id", "payloadHash", "response"])
    .where("key", "=", key)
    .where((where) =>
      orgId === null
        ? where.and([where("orgId", "is", null), where("userId", "=", userId)])
        : where("orgId", "=", orgId),
    )
    .executeTakeFirst();
  if (!stored?.response || stored.payloadHash !== payloadHash) {
    throw new AppError("IDEMPOTENCY_CONFLICT");
  }
  return {
    id: stored.id,
    replay: stored.response as unknown as CommandResponse<unknown>,
  };
}

/** Ends a command: the audit row and the response in one statement (ARC-003 §5). */
export async function storeResponse(
  unitOfWork: UnitOfWork,
  claim: IdempotencyClaim,
  response: CommandResponse<unknown>,
  audit: RawBuilder<unknown>,
): Promise<void> {
  await sql`
    with audited as (${audit})
    update kernel.idempotency_key set response = ${JSON.stringify(response)}
    where id = ${claim.id}`.execute(unitOfWork.tables<DB>());
}

/** The same text for the same content, whatever the order of an object's keys. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_, entry: unknown) =>
    entry && typeof entry === "object" && !Array.isArray(entry)
      ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => (a < b ? -1 : 1)))
      : entry,
  );
}
