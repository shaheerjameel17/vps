import { AppError, type MemberActor, type UnitOfWork } from "@vps/server-platform/kernel";
import { requireEverywhere } from "../../shared/public";
import type { Tables } from "./tables";

/**
 * Working time and roles are not among the "limited fields" a Member may change of their own
 * record (DOM-009 §4), so these commands need the capability for the whole organization.
 */
export function requireEditor(actor: MemberActor, unitOfWork: UnitOfWork): void {
  requireEverywhere(actor, "people.profile.edit", unitOfWork);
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

/** Somebody who can take on work: a project, a task. */
export async function requireActivePerson(
  unitOfWork: UnitOfWork,
  personId: string,
): Promise<void> {
  const person = await unitOfWork
    .tables<Tables>()
    .selectFrom("tenancy.personDirectory")
    .select("status")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", personId)
    .executeTakeFirst();
  if (!person) throw new AppError("NOT_FOUND");
  if (person.status !== "active") {
    throw new AppError("WRONG_STATUS", { status: person.status });
  }
}
