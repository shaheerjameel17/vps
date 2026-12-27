import { AppError, type MemberActor, type UnitOfWork } from "@vps/server-platform/kernel";
import { sql } from "kysely";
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
 * the profile the first time something about their time is recorded or decided. Creating and
 * locking take one statement, so that every command can afford it (ARC-003 §5). Commands
 * that lock several people lock those of a project's allocations, who all have a profile.
 */
export async function lockResources(
  unitOfWork: UnitOfWork,
  personIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(personIds)];
  if (ids.length === 0) return;
  const orgId = unitOfWork.organizationId;
  const lockAll = async () => {
    const { rows } = await sql`
      with created as (
        insert into people.resource_profile (org_id, id)
        select org_id, id from tenancy.person_directory
        where org_id = ${orgId} and id = any(${ids}::uuid[])
        order by id
        on conflict do nothing
        returning id
      ), locked as (
        select id from people.resource_profile
        where org_id = ${orgId} and id = any(${ids}::uuid[])
        order by id
        for update
      )
      select id from created union all select id from locked`.execute(
      unitOfWork.tables<Tables>(),
    );
    return rows.length === ids.length;
  };
  // When somebody else was creating a profile, the first statement has waited for them, but
  // only a second one sees the row.
  if (!(await lockAll()) && !(await lockAll())) throw new AppError("NOT_FOUND");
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
