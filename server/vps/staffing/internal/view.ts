// The shapes that several answers of this module share.
import type { UnitOfWork } from "@vps/server-platform/kernel";
import { organizationSettings } from "@vps/server-platform/tenancy";
import { addDays, weekStartOf, type BusinessDate, type EffortMode } from "@vps/domain";
import { sql } from "kysely";
import { loadOf, max, min, type AllocationRow } from "./load";
import type { Tables } from "./tables";

const weekDays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

/** The first day of each week, and the last day of all. */
export async function windowOf(
  unitOfWork: UnitOfWork,
  input: { startDate: BusinessDate; weeks: number },
) {
  const { weekStart } = await organizationSettings(unitOfWork);
  const first = weekStartOf(input.startDate, weekDays.indexOf(weekStart));
  const weeks = Array.from({ length: input.weeks }, (_, index) =>
    addDays(first, index * 7),
  );
  return { weeks, startDate: first, endDate: addDays(first, input.weeks * 7 - 1) };
}

export const sum = (minutes: readonly number[]) =>
  minutes.reduce((total, each) => total + each, 0);
/** The days of a window, seven at a time. */
export const byWeek = <Day>(days: readonly Day[]): Day[][] =>
  Array.from({ length: Math.ceil(days.length / 7) }, (_, index) =>
    days.slice(index * 7, index * 7 + 7),
  );

export const projectRef = ({ project }: AllocationRow) => {
  const { id, publicId, code, name, status } = project;
  return { id, publicId, code, name, status };
};
export const effortOf = <
  Row extends { startDate: string; endDate: string; value: number },
>(
  row: Row & { mode: string },
) => ({
  startDate: row.startDate,
  endDate: row.endDate,
  mode: row.mode as EffortMode,
  value: row.value,
});
export const roleRef = (row: { roleId: string | null; roleName: string | null }) =>
  row.roleId !== null && row.roleName !== null
    ? { id: row.roleId, name: row.roleName }
    : null;
export const uniqueProjects = (rows: readonly AllocationRow[]) => [
  ...new Map(rows.map((row) => [row.project.id, projectRef(row)])).values(),
];

/** An allocation as the lists show it, with all of its minutes. */
export function allocationView(row: AllocationRow & { load: Record<string, number> }) {
  const ack = row.overallocationAck;
  return {
    id: row.id,
    ...effortOf(row),
    minutes: sum(Object.values(row.load)),
    role: roleRef(row),
    staffingDemandId: row.demandId,
    isBillable: row.isBillable,
    overallocationAck: ack
      ? {
          reason: ack.reason,
          at: ack.at,
          by: row.acknowledgedBy ?? "",
          dates: ack.conflictingDates,
        }
      : null,
    version: row.version,
  };
}

/** Every allocation with its minutes on all of its days, in the order given. */
export async function loadWhole(unitOfWork: UnitOfWork, rows: readonly AllocationRow[]) {
  const [first] = rows;
  if (!first) return [];
  const loads = await loadOf(unitOfWork, {
    personIds: [...new Set(rows.map(({ personId }) => personId))],
    startDate: rows.reduce((date, row) => min(date, row.startDate), first.startDate),
    endDate: rows.reduce((date, row) => max(date, row.endDate), first.endDate),
    allocations: rows,
  });
  const work = new Map(
    [...loads.values()].flatMap((load) => load.work).map((row) => [row.id, row]),
  );
  return rows.flatMap(({ id }) => work.get(id) ?? []);
}

/** The people behind some ids. */
export async function peopleOf(unitOfWork: UnitOfWork, personIds: readonly string[]) {
  const rows = await unitOfWork
    .tables<Tables>()
    .selectFrom("tenancy.personDirectory")
    .select(["id", "publicId", "fullName"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where(sql<boolean>`id = any(${personIds}::uuid[])`)
    .execute();
  return new Map(rows.map((row) => [row.id, row]));
}
