// What the staffing module does for others: list, end and re-check allocations.
import type { AffectedWork } from "@vps/contracts";
import type { UnitOfWork } from "@vps/server-platform/kernel";
import {
  conflictsIn,
  endingOn,
  type BusinessDate,
  type DailyMinutes,
  type Effort,
} from "@vps/domain";
import { sql } from "kysely";
import type { ProjectConflicts } from "../../delivery/public";
import { capacityOf, lockResources } from "../../people/public";
import { listAllocations, loadOf, max, min, minutesOf } from "./load";
import type { Tables } from "./tables";
import { peopleOf } from "./view";

/**
 * Work that a person is still booked for after their last day (I-ID-5). For a command that
 * has saved that day: with the person locked, an allocation is either in the answer or
 * decided after the command, with the last day known.
 */
export async function findWorkAfter(
  unitOfWork: UnitOfWork,
  personId: string,
  lastDay: BusinessDate,
): Promise<AffectedWork[]> {
  await lockResources(unitOfWork, [personId]);
  const rows = await listAllocations(unitOfWork, { personIds: [personId] });
  return rows
    .filter(({ endDate }) => endDate > lastDay)
    .map(({ id, project, startDate, endDate }) => ({
      kind: "allocation",
      id,
      label: project.name,
      startDate,
      endDate,
    }));
}

/** The allocations on a project that reach past a day, or all of them. */
export async function listProjectAllocations(
  unitOfWork: UnitOfWork,
  projectId: string,
  after?: BusinessDate,
): Promise<AffectedWork[]> {
  return describe(unitOfWork, await selectOnProject(unitOfWork, projectId, after));
}

async function describe(
  unitOfWork: UnitOfWork,
  rows: Awaited<ReturnType<typeof selectOnProject>>,
): Promise<AffectedWork[]> {
  const people = await peopleOf(
    unitOfWork,
    rows.map(({ personId }) => personId),
  );
  return rows.map(({ id, personId, startDate, endDate }) => ({
    kind: "allocation",
    id,
    label: people.get(personId)?.fullName ?? "",
    startDate,
    endDate,
  }));
}

/** Whatever the project's status: it may have been closed a moment ago. */
const selectOnProject = (
  unitOfWork: UnitOfWork,
  projectId: string,
  after?: BusinessDate,
) =>
  unitOfWork
    .tables<Tables>()
    .selectFrom("staffing.allocation")
    .select(["id", "resourceId as personId", "startDate", "endDate", "mode", "value"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("projectId", "=", projectId)
    .where("removedAt", "is", null)
    .$if(after !== undefined, (query) => query.where("endDate", ">", after ?? ""))
    .orderBy("startDate")
    .orderBy("id")
    .execute();

/** The capacity of each person over all dates of their allocations. */
export async function fullCapacity(
  unitOfWork: UnitOfWork,
  allocations: readonly { personId: string; startDate: string; endDate: string }[],
): Promise<Map<string, DailyMinutes>> {
  const [first] = allocations;
  if (!first) return new Map();
  const capacities = await capacityOf(
    unitOfWork,
    [...new Set(allocations.map(({ personId }) => personId))],
    allocations.reduce((start, { startDate }) => min(start, startDate), first.startDate),
    allocations.reduce((end, { endDate }) => max(end, endDate), first.endDate),
  );
  return new Map([...capacities].map(([id, days]) => [id, minutesOf(days)]));
}

/**
 * Ends every allocation of a project on a day, and says what they were (DOM-005 §2). One
 * that would only start later is taken back. The caller holds the project's lock, so no
 * allocation is added or changed meanwhile.
 */
export async function endAllocations(
  unitOfWork: UnitOfWork,
  projectId: string,
  lastDay: BusinessDate,
): Promise<AffectedWork[]> {
  const rows = await selectOnProject(unitOfWork, projectId, lastDay);
  if (rows.length === 0) return [];
  await lockResources(
    unitOfWork,
    rows.map(({ personId }) => personId),
  );
  const capacity = await fullCapacity(
    unitOfWork,
    rows.filter(({ mode }) => mode === "total_minutes"),
  );
  const changes = rows.map((row) => {
    const next = endingOn(row as Effort, lastDay, capacity.get(row.personId) ?? {});
    return { id: row.id, end_date: next?.endDate ?? null, value: next?.value ?? null };
  });
  await sql`
    update staffing.allocation as allocation set
      end_date = coalesce(change.end_date, allocation.end_date),
      value = coalesce(change.value, allocation.value),
      removed_at = case when change.end_date is null then now() end,
      version = allocation.version + 1
    from jsonb_to_recordset(${JSON.stringify(changes)}::jsonb)
      as change (id uuid, end_date date, value int)
    where allocation.org_id = ${unitOfWork.organizationId} and allocation.id = change.id
  `.execute(unitOfWork.tables<Tables>());
  return describe(unitOfWork, rows);
}

/**
 * Who has more work than time on the days of a project's allocations, counting the project
 * as committed. For the confirmation of a project, which it never blocks (DOM-007 §7). The
 * confirmation itself asks with the people locked, so that work which is saved at the same
 * moment is counted here or counts this project. It holds the project's lock, so that these
 * stay the people concerned. A query, which only looks ahead, takes no lock.
 */
export async function findConflicts(
  unitOfWork: UnitOfWork,
  projectId: string,
  { lock }: { lock: boolean },
): Promise<ProjectConflicts> {
  const own = await listAllocations(unitOfWork, { projectId });
  const [first] = own;
  if (!first) return [];
  const personIds = [...new Set(own.map(({ personId }) => personId))];
  if (lock) await lockResources(unitOfWork, personIds);
  const startDate = own.reduce((date, row) => min(date, row.startDate), first.startDate);
  const endDate = own.reduce((date, row) => max(date, row.endDate), first.endDate);
  const all = await listAllocations(unitOfWork, {
    personIds,
    dates: { startDate, endDate },
  });
  const loads = await loadOf(unitOfWork, {
    personIds,
    startDate,
    endDate,
    allocations: all.map((row) =>
      row.project.id === projectId
        ? { ...row, project: { ...row.project, status: "confirmed" } }
        : row,
    ),
  });
  const people = await peopleOf(unitOfWork, personIds);
  return personIds.flatMap((personId) => {
    const load = loads.get(personId);
    const mine = load?.work.filter(({ project }) => project.id === projectId) ?? [];
    const days = conflictsIn(load?.days ?? []).filter(({ date }) =>
      mine.some((row) => (row.load[date] ?? 0) > 0),
    );
    return days.length > 0
      ? [{ personId, fullName: people.get(personId)?.fullName ?? "", days }]
      : [];
  });
}
