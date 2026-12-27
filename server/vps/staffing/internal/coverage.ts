import { staffing } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import { AppError, handleQuery, type UnitOfWork } from "@vps/server-platform/kernel";
import { addDays, needCoverage, within, type BusinessDate } from "@vps/domain";
import { sql } from "kysely";
import { standardCapacity } from "../../people/public";
import { listAllocations, loadOf, max, min, type AllocationRow } from "./load";
import type { Tables } from "./tables";
import { allocationView, effortOf, loadWhole, peopleOf, sum, windowOf } from "./view";

const selectNeeds = (unitOfWork: UnitOfWork) =>
  unitOfWork
    .tables<Tables>()
    .selectFrom("staffing.staffingDemand as need")
    .innerJoin("people.roleDirectory as role", (join) =>
      join.onRef("role.orgId", "=", "need.orgId").onRef("role.id", "=", "need.roleId"),
    )
    .innerJoin("delivery.projectDirectory as project", (join) =>
      join
        .onRef("project.orgId", "=", "need.orgId")
        .onRef("project.id", "=", "need.projectId"),
    )
    .select([
      "need.id",
      "need.roleId",
      "role.name as roleName",
      "need.startDate",
      "need.endDate",
      "need.mode",
      "need.value",
      "need.priority",
      "need.notes",
      "need.version",
      "need.projectId",
      "project.publicId",
      "project.code",
      "project.name",
      "project.status",
      "project.probability",
    ])
    .where("need.orgId", "=", unitOfWork.organizationId)
    .where("need.status", "=", "open")
    .orderBy("role.name")
    .orderBy("need.startDate")
    .orderBy("need.id");
type NeedRow = Awaited<ReturnType<ReturnType<typeof selectNeeds>["execute"]>>[number];

/** What the allocations of each need leave open on its days, inside a window if given. */
async function coverageOf(
  unitOfWork: UnitOfWork,
  needs: readonly NeedRow[],
  allocations: readonly AllocationRow[],
  window?: { startDate: BusinessDate; endDate: BusinessDate },
) {
  const efforts = needs.map((need) => {
    const effort = effortOf(need);
    return window ? within(effort, window.startDate, window.endDate) : effort;
  });
  const [first] = efforts;
  if (!first) return [];
  const startDate = efforts.reduce(
    (date, need) => min(date, need.startDate),
    first.startDate,
  );
  const endDate = efforts.reduce((date, need) => max(date, need.endDate), first.endDate);
  const standard = await standardCapacity(unitOfWork, startDate, endDate);
  const loads = await loadOf(unitOfWork, {
    personIds: [...new Set(allocations.map(({ personId }) => personId))],
    startDate,
    endDate,
    allocations,
  });
  const work = [...loads.values()].flatMap((load) => load.work);
  return needs.map((need, index) => ({
    need,
    coverage: needCoverage({
      need: efforts[index] ?? effortOf(need),
      standard,
      probability: need.status === "tentative" ? need.probability : 100,
      loads: work.filter(({ demandId }) => demandId === need.id).map(({ load }) => load),
    }),
  }));
}

const unfilledNeeds = handleQuery(
  staffing.unfilledNeeds,
  async ({ unitOfWork, actor }, input) => {
    // A Member sees their own bookings, not what projects lack.
    const { organizationId } = unitOfWork;
    if (!can(actor, "staffing.view", { organizationId })) throw new AppError("FORBIDDEN");
    const { weeks, startDate, endDate } = await windowOf(unitOfWork, input);
    const needs = await selectNeeds(unitOfWork)
      .where("project.status", "not in", ["completed", "cancelled"])
      .where(
        sql<boolean>`daterange(need.start_date, need.end_date, '[]')
          && daterange(${startDate}::date, ${endDate}::date, '[]')`,
      )
      .execute();
    const allocations = await listAllocations(unitOfWork, {
      demandIds: needs.map(({ id }) => id),
    });
    const covered = await coverageOf(unitOfWork, needs, allocations, {
      startDate,
      endDate,
    });
    const roles = new Map<string, typeof covered>();
    for (const entry of covered) {
      const isOpen = entry.coverage.days.some(
        ({ date, unfilled }) => unfilled > 0 && date >= startDate && date <= endDate,
      );
      if (!isOpen) continue;
      roles.set(entry.need.roleId, [...(roles.get(entry.need.roleId) ?? []), entry]);
    }
    const weekly = (entries: typeof covered) =>
      weeks.map((start) => {
        const end = addDays(start, 6);
        return sum(
          entries.flatMap(({ coverage }) =>
            coverage.days
              .filter(({ date }) => date >= start && date <= end)
              .map(({ unfilled }) => unfilled),
          ),
        );
      });
    return {
      weeks,
      items: [...roles].map(([id, entries]) => ({
        role: { id, name: entries[0]?.need.roleName ?? "" },
        committed: weekly(entries.filter(({ need }) => need.status !== "tentative")),
        tentative: weekly(entries.filter(({ need }) => need.status === "tentative")),
        needs: entries.map(({ need }) => ({
          id: need.id,
          project: {
            id: need.projectId,
            publicId: need.publicId,
            code: need.code,
            name: need.name,
            status: need.status as "active",
          },
          ...effortOf(need),
        })),
      })),
    };
  },
);

const projectStaffing = handleQuery(
  staffing.projectStaffing,
  async ({ unitOfWork, actor }, { publicId }) => {
    const { organizationId } = unitOfWork;
    const project = await unitOfWork
      .tables<Tables>()
      .selectFrom("delivery.projectDirectory")
      .select("id")
      .where("orgId", "=", organizationId)
      .where("publicId", "=", publicId)
      .executeTakeFirst();
    // Seeing one's own bookings is not enough to see who else is on a project.
    if (!project || !can(actor, "staffing.view", { organizationId })) {
      throw new AppError("NOT_FOUND");
    }
    const needs = await selectNeeds(unitOfWork)
      .where("need.projectId", "=", project.id)
      .execute();
    const rows = await listAllocations(unitOfWork, { projectId: project.id });
    const covered = await coverageOf(unitOfWork, needs, rows);
    const everything = await loadWhole(unitOfWork, rows);
    const people = await peopleOf(
      unitOfWork,
      rows.map(({ personId }) => personId),
    );
    return {
      needs: covered.map(({ need, coverage }) => {
        const open = coverage.days.filter(({ unfilled }) => unfilled > 0);
        return {
          id: need.id,
          role: { id: need.roleId, name: need.roleName },
          ...effortOf(need),
          priority: need.priority as "none",
          notes: need.notes,
          version: need.version,
          demand: coverage.demand,
          covered: coverage.covered,
          unfilled: coverage.unfilled,
          unfilledFrom: open[0]?.date ?? null,
          unfilledTo: open.at(-1)?.date ?? null,
        };
      }),
      allocations: everything.flatMap((row) => {
        const person = people.get(row.personId);
        return person ? [{ ...allocationView(row), person }] : [];
      }),
    };
  },
);

export const coverageQueries = [unfilledNeeds, projectStaffing];
