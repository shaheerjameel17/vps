import { newUuid, type AuditEntry, type UnitOfWork } from "../../kernel/public";
import type { DB } from "../db/types";

/** Writes the audit row in the command's own transaction (DOM-010 §3). */
export async function recordAudit(
  unitOfWork: UnitOfWork,
  event: AuditEntry & { command: string },
): Promise<void> {
  const { actorId } = unitOfWork;
  await unitOfWork
    .tables<DB>()
    .insertInto("audit.auditEvent")
    .values({
      id: newUuid(),
      orgId: unitOfWork.organizationId,
      actorType: actorId ? "user" : "system",
      actorId,
      command: event.command,
      targetIds: event.targetIds,
      changes: JSON.stringify(event.changes),
      requestId: unitOfWork.requestId,
    })
    .execute();
}
