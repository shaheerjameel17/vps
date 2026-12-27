// What people are booked for, day by day: the one place that puts allocations and capacity
// together (DOM-007 §5). The arithmetic itself is in packages/domain.
import type { UnitOfWork } from "@vps/server-platform/kernel";
import {
  dailyLoad,
  measuresOf,
  within,
  type BusinessDate,
  type CapacityDay,
  type DailyMinutes,
  type DayMeasures,
  type Effort,
  type EffortMode,
  type ProjectStatus,
} from "@vps/domain";
import { sql } from "kysely";
import { capacityOf } from "../../people/public";
import type { Tables } from "./tables";

export type Acknowledgement = {
  by: string;
  at: string;
  reason: string;
  conflictingDates: string[];
};

export type AllocationRow = Effort & {
  id: string;
  personId: string;
  demandId: string | null;
  roleId: string | null;
  roleName: string | null;
  isBillable: boolean;
  overallocationAck: Acknowledgement | null;
  acknowledgedBy: string | null;
  version: number;
  project: {
    id: string;
    publicId: string;
    code: string;
    name: string;
    status: ProjectStatus;
    probability: number;
  };
};

type Selection = {
  personIds?: readonly string[];
  projectId?: string;
  demandIds?: readonly string[];
  /** Only what has a day in these dates. */
  dates?: { startDate: BusinessDate; endDate: BusinessDate };
};

/** Allocations that count: not removed, and on projects that are not closed. */
export async function listAllocations(
  unitOfWork: UnitOfWork,
  selection: Selection,
): Promise<AllocationRow[]> {
  const rows = await selectAllocations(unitOfWork, selection)
    .orderBy("allocation.startDate")
    .orderBy("allocation.id")
    .execute();
  return rows.map(toAllocation);
}

/** The same, for a statement that reads something else along with them. */
export const selectAllocations = (
  unitOfWork: UnitOfWork,
  { personIds, projectId, demandIds, dates }: Selection,
) =>
  unitOfWork
    .tables<Tables>()
    .selectFrom("staffing.allocation as allocation")
    .innerJoin("delivery.projectDirectory as project", (join) =>
      join
        .onRef("project.orgId", "=", "allocation.orgId")
        .onRef("project.id", "=", "allocation.projectId"),
    )
    .leftJoin("people.roleDirectory as role", (join) =>
      join
        .onRef("role.orgId", "=", "allocation.orgId")
        .onRef("role.id", "=", "allocation.roleId"),
    )
    .leftJoin("tenancy.personDirectory as acknowledger", (join) =>
      join
        .onRef("acknowledger.orgId", "=", "allocation.orgId")
        .on(
          sql<boolean>`acknowledger.id = (allocation.overallocation_ack ->> 'by')::uuid`,
        ),
    )
    .select([
      "allocation.id",
      "allocation.resourceId as personId",
      "allocation.demandId",
      "allocation.roleId",
      "role.name as roleName",
      "allocation.startDate",
      "allocation.endDate",
      "allocation.mode",
      "allocation.value",
      "allocation.isBillable",
      "allocation.overallocationAck",
      "acknowledger.fullName as acknowledgedBy",
      "allocation.version",
      "project.id as projectId",
      "project.publicId",
      "project.code",
      "project.name",
      "project.status",
      "project.probability",
    ])
    .where("allocation.orgId", "=", unitOfWork.organizationId)
    .where("allocation.removedAt", "is", null)
    .where("project.status", "not in", ["completed", "cancelled"])
    .$if(personIds !== undefined, (query) =>
      query.where(sql<boolean>`allocation.resource_id = any(${personIds}::uuid[])`),
    )
    .$if(projectId !== undefined, (query) =>
      query.where("allocation.projectId", "=", projectId ?? ""),
    )
    .$if(demandIds !== undefined, (query) =>
      query.where(sql<boolean>`allocation.demand_id = any(${demandIds}::uuid[])`),
    )
    .$if(dates !== undefined, (query) =>
      query.where(
        sql<boolean>`daterange(allocation.start_date, allocation.end_date, '[]')
          && daterange(${dates?.startDate}::date, ${dates?.endDate}::date, '[]')`,
      ),
    );

export type SelectedAllocation = Awaited<
  ReturnType<ReturnType<typeof selectAllocations>["executeTakeFirstOrThrow"]>
>;

export const toAllocation = ({
  projectId: id,
  publicId,
  code,
  name,
  status,
  probability,
  ...row
}: SelectedAllocation): AllocationRow => ({
  ...row,
  mode: row.mode as EffortMode,
  overallocationAck: row.overallocationAck as Acknowledgement | null,
  project: { id, publicId, code, name, status: status as ProjectStatus, probability },
});

/** The dates that have to be known to say what these efforts take inside a window. */
function reachOf(
  efforts: readonly Effort[],
  startDate: BusinessDate,
  endDate: BusinessDate,
): [BusinessDate, BusinessDate] {
  const inside = efforts.map((effort) => within(effort, startDate, endDate));
  return [
    inside.reduce((first, effort) => min(first, effort.startDate), startDate),
    inside.reduce((last, effort) => max(last, effort.endDate), endDate),
  ];
}
export const min = (a: string, b: string) => (a < b ? a : b);
export const max = (a: string, b: string) => (a > b ? a : b);

export type PersonLoad = {
  /** The days of the window. */
  capacity: CapacityDay[];
  days: DayMeasures[];
  /** Each allocation with its minutes on the days of the window. */
  work: (AllocationRow & { load: DailyMinutes })[];
};

/** What each person can work and is booked for on every day of a window. */
export async function loadOf(
  unitOfWork: UnitOfWork,
  input: {
    personIds: readonly string[];
    startDate: BusinessDate;
    endDate: BusinessDate;
    allocations: readonly AllocationRow[];
  },
): Promise<Map<string, PersonLoad>> {
  const { personIds, startDate, endDate } = input;
  const allocations = input.allocations.filter(
    (row) => row.startDate <= endDate && row.endDate >= startDate,
  );
  const capacities = await capacityOf(
    unitOfWork,
    personIds,
    ...reachOf(allocations, startDate, endDate),
  );
  const byPerson = Map.groupBy(allocations, ({ personId }) => personId);
  const loads = new Map<string, PersonLoad>();
  for (const personId of personIds) {
    const known = capacities.get(personId) ?? [];
    const capacity = minutesOf(known);
    const work = (byPerson.get(personId) ?? []).map((row) => ({
      ...row,
      load: dailyLoad(within(row, startDate, endDate), capacity),
    }));
    loads.set(personId, {
      capacity: known.filter(({ date }) => date >= startDate && date <= endDate),
      days: measuresOf({
        startDate,
        endDate,
        capacity,
        work: work.map(({ project, isBillable, load }) => ({
          ...project,
          isBillable,
          load,
        })),
      }),
      work,
    });
  }
  return loads;
}

export const minutesOf = (days: readonly CapacityDay[]): DailyMinutes =>
  Object.fromEntries(days.map(({ date, capacity }) => [date, capacity]));

/** What takes a whole working day away, or `null`. */
export function closedReason(day: CapacityDay): "holiday" | "time_off" | null {
  if (day.pattern === 0 || day.capacity > 0) return null;
  return day.leave > 0 ? "time_off" : "holiday";
}
