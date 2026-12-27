import { can } from "@vps/server-platform/authz";
import { AppError, type MemberActor, type UnitOfWork } from "@vps/server-platform/kernel";
import type { Tables } from "./tables";

/**
 * Working time and roles are not among the "limited fields" a Member may change of their own
 * record (DOM-009 §4), so these commands need the capability for the whole organization. The
 * refusal comes before any record is looked up, and so tells nothing about one.
 */
export function requireEditor(actor: MemberActor, unitOfWork: UnitOfWork): void {
  const { organizationId } = unitOfWork;
  if (!can(actor, "people.profile.edit", { organizationId })) {
    throw new AppError("FORBIDDEN");
  }
}

/**
 * Locks the resource profile of each person until the end of the transaction (DOM-010 §5),
 * in the order of their ids, so that two commands never wait for each other. A person gets
 * the profile the first time something about their time is recorded.
 */
export async function lockResources(
  unitOfWork: UnitOfWork,
  personIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(personIds)];
  if (ids.length === 0) return;
  const orgId = unitOfWork.organizationId;
  const tables = unitOfWork.tables<Tables>();
  const lock = () =>
    tables
      .selectFrom("people.resourceProfile")
      .select("id")
      .where("orgId", "=", orgId)
      .where("id", "in", ids)
      .orderBy("id")
      .forUpdate()
      .execute();
  if ((await lock()).length === ids.length) return;
  await tables
    .insertInto("people.resourceProfile")
    .columns(["orgId", "id"])
    .expression((from) =>
      from
        .selectFrom("tenancy.personDirectory")
        .select(["orgId", "id"])
        .where("orgId", "=", orgId)
        .where("id", "in", ids)
        .orderBy("id"),
    )
    .onConflict((conflict) => conflict.doNothing())
    .execute();
  if ((await lock()).length < ids.length) throw new AppError("NOT_FOUND");
}
