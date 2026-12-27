import { sql } from "kysely";
import { newUuid, type AuditEntry, type UnitOfWork } from "../../kernel/public";
import type { DB } from "../db/types";

type AuditEvent = AuditEntry & { command: string };

/** The audit row, for the command's own transaction (DOM-010 §3). */
export function auditStatement(unitOfWork: UnitOfWork, event: AuditEvent) {
  const { actorId, organizationId, requestId } = unitOfWork;
  return sql`
    insert into audit.audit_event
      (id, org_id, actor_type, actor_id, command, target_ids, changes, request_id)
    values (${newUuid()}, ${organizationId}, ${actorId ? "user" : "system"}, ${actorId},
      ${event.command}, ${event.targetIds}, ${JSON.stringify(event.changes)}, ${requestId})`;
}

/** Writes it by itself, for what changes something without being a command. */
export async function recordAudit(
  unitOfWork: UnitOfWork,
  event: AuditEvent,
): Promise<void> {
  await auditStatement(unitOfWork, event).execute(unitOfWork.tables<DB>());
}
