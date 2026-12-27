import { staffing } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import { AppError, handleQuery, type UnitOfWork } from "@vps/server-platform/kernel";
import {
  addDays,
  conflictsIn,
  convertEffort,
  projectCategory,
  type EffortMode,
  type ProjectStatus,
} from "@vps/domain";
import { assess, overallocationPolicy, proposedId } from "./check";
import { closedReason, listAllocations, loadOf, minutesOf } from "./load";
import type { Tables } from "./tables";
import { allocationView, loadWhole, projectRef, sum, uniqueProjects } from "./view";

const allocations = handleQuery(
  staffing.allocations,
  async ({ unitOfWork, actor }, { publicId, startDate, endDate }) => {
    const { organizationId } = unitOfWork;
    const person = await unitOfWork
      .tables<Tables>()
      .selectFrom("tenancy.personDirectory")
      .select("id")
      .where("orgId", "=", organizationId)
      .where("publicId", "=", publicId)
      .executeTakeFirst();
    if (
      !person ||
      !can(actor, "staffing.view", { organizationId, personId: person.id })
    ) {
      throw new AppError("NOT_FOUND");
    }
    const personIds = [person.id];
    const rows = await listAllocations(unitOfWork, {
      personIds,
      dates: { startDate, endDate },
    });
    const loads = await loadOf(unitOfWork, {
      personIds,
      startDate,
      endDate,
      allocations: rows,
    });
    const accepted = new Set(
      rows.flatMap((row) => row.overallocationAck?.conflictingDates ?? []),
    );
    const over: {
      startDate: string;
      endDate: string;
      excess: number;
      isAcknowledged: boolean;
    }[] = [];
    // Days that follow each other are one stretch, if somebody accepted all of it or none.
    for (const { date, excess } of conflictsIn(loads.get(person.id)?.days ?? [])) {
      const last = over.at(-1);
      const isAcknowledged = accepted.has(date);
      if (last?.isAcknowledged === isAcknowledged && addDays(last.endDate, 1) === date) {
        last.endDate = date;
        last.excess += excess;
      } else {
        over.push({ startDate: date, endDate: date, excess, isAcknowledged });
      }
    }
    return {
      items: (await loadWhole(unitOfWork, rows)).map((row) => ({
        ...allocationView(row),
        project: projectRef(row),
      })),
      over,
    };
  },
);

async function findProject(unitOfWork: UnitOfWork, projectId: string) {
  const project = await unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.projectDirectory")
    .select(["id", "publicId", "code", "name", "status", "probability"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", projectId)
    .executeTakeFirst();
  if (!project) throw new AppError("NOT_FOUND");
  return { ...project, status: project.status as ProjectStatus };
}

const modes: EffortMode[] = ["percent", "minutes_per_day", "total_minutes"];

const allocationPreview = handleQuery(
  staffing.allocationPreview,
  async ({ unitOfWork, actor }, input) => {
    const { organizationId } = unitOfWork;
    if (!can(actor, "staffing.allocation.manage", { organizationId })) {
      throw new AppError("FORBIDDEN");
    }
    const { personId, projectId, allocationId, ...effort } = input;
    const project = await findProject(unitOfWork, projectId);
    await requirePerson(unitOfWork, personId);
    if (allocationId) await requireAllocation(unitOfWork, allocationId, projectId);
    if (projectCategory(project.status) === "closed") {
      throw new AppError("WRONG_STATUS", { status: project.status });
    }
    const { capacity, work, conflicts, tentativeOver } = await assess(unitOfWork, {
      personId,
      effort,
      project,
      replaces: allocationId,
    });
    const amount = (mode: EffortMode) =>
      convertEffort(effort, mode, minutesOf(capacity))?.value ?? null;
    const [percent = null, perDay = null, total = null] = modes.map(amount);
    return {
      amounts: { percent, minutes_per_day: perDay, total_minutes: total },
      projects: uniqueProjects(work),
      days: capacity.map((day) => {
        const minutes: Record<string, number> = {};
        for (const row of work) {
          const key = row.id === proposedId ? proposedId : row.project.id;
          minutes[key] = sum([minutes[key] ?? 0, row.load[day.date] ?? 0]);
        }
        return {
          date: day.date,
          capacity: day.capacity,
          closed: closedReason(day),
          minutes,
        };
      }),
      policy: await overallocationPolicy(unitOfWork),
      conflicts,
      tentativeOver,
    };
  },
);

async function requirePerson(unitOfWork: UnitOfWork, personId: string) {
  const person = await unitOfWork
    .tables<Tables>()
    .selectFrom("tenancy.personDirectory")
    .select("id")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", personId)
    .executeTakeFirst();
  if (!person) throw new AppError("NOT_FOUND");
}

async function requireAllocation(
  unitOfWork: UnitOfWork,
  allocationId: string,
  projectId: string,
) {
  const allocation = await unitOfWork
    .tables<Tables>()
    .selectFrom("staffing.allocation")
    .select("id")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", allocationId)
    .where("projectId", "=", projectId)
    .where("removedAt", "is", null)
    .executeTakeFirst();
  if (!allocation) throw new AppError("NOT_FOUND");
}

export const personQueries = [allocations, allocationPreview];
