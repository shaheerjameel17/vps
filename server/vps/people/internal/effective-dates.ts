import type { UnitOfWork } from "@vps/server-platform/kernel";
import { sql } from "kysely";
import type { Tables } from "./tables";

const constraints = {
  "people.workingPattern": "people.working_pattern_overlap",
  "people.calendarAssignment": "people.calendar_assignment_overlap",
} as const;

/**
 * Changes what holds for a person from a date on, and ends each entry where the next one
 * starts. The caller holds the person's profile lock. The database refuses two that hold on
 * one date (I-CAL-1); it looks again at the end of this function.
 */
export async function changeEffectiveDates(
  unitOfWork: UnitOfWork,
  table: keyof typeof constraints,
  personId: string,
  change: () => Promise<void>,
): Promise<void> {
  const tables = unitOfWork.tables<Tables>();
  const constraint = sql.raw(constraints[table]);
  await sql`set constraints ${constraint} deferred`.execute(tables);
  await change();
  await sql`
    update ${sql.table(table)} as entry set effective_to = linked.next
    from (
      select effective_from, lead(effective_from) over (order by effective_from) as next
      from ${sql.table(table)}
      where org_id = ${unitOfWork.organizationId} and person_id = ${personId}
    ) as linked
    where entry.org_id = ${unitOfWork.organizationId} and entry.person_id = ${personId}
      and entry.effective_from = linked.effective_from
      and entry.effective_to is distinct from linked.next`.execute(tables);
  await sql`set constraints ${constraint} immediate`.execute(tables);
}
