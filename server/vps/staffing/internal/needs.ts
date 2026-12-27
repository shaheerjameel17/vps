import { staffing } from "@vps/contracts";
import {
  AppError,
  handleCommand,
  type MemberActor,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { hasCapacity, projectCategory, type Effort } from "@vps/domain";
import { holdProjectStatus } from "../../delivery/public";
import { requireRole, standardCapacity } from "../../people/public";
import {
  createWithId,
  markChanged,
  requireEverywhere,
  requireVersion,
} from "../../shared/public";
import type { Tables } from "./tables";

/** A need is measured on the organization's standard day (DOM-007 §3). */
async function requireCapacity(unitOfWork: UnitOfWork, effort: Effort): Promise<void> {
  const { startDate, endDate } = effort;
  if (!hasCapacity(effort, await standardCapacity(unitOfWork, startDate, endDate))) {
    throw new AppError("NO_CAPACITY_IN_RANGE");
  }
}

function requireOpenProject(status: string): void {
  if (projectCategory(status as "active") === "closed") {
    throw new AppError("WRONG_STATUS", { status });
  }
}

const createStaffingDemand = handleCommand(
  staffing.createStaffingDemand,
  async ({ unitOfWork, actor }, { staffingDemandId, ...fields }) => {
    requireEverywhere(actor, "staffing.demand.manage", unitOfWork);
    const project = await holdProjectStatus(unitOfWork, fields.projectId);
    await requireRole(unitOfWork, fields.roleId);
    requireOpenProject(project.status);
    await requireCapacity(unitOfWork, fields);
    await createWithId(
      unitOfWork
        .tables<Tables>()
        .insertInto("staffing.staffingDemand")
        .values({ id: staffingDemandId, orgId: unitOfWork.organizationId, ...fields })
        .execute(),
      { table: "staffing_demand", field: "staffingDemandId" },
    );
    return {
      result: { staffingDemandId },
      versions: { [staffingDemandId]: 1 },
      audit: {
        targetIds: [staffingDemandId, fields.projectId],
        changes: markChanged(fields),
      },
    };
  },
);

/** The need, with its row locked until the end of the transaction. */
async function lockDemand(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  staffingDemandId: string,
) {
  requireEverywhere(actor, "staffing.demand.manage", unitOfWork);
  const demand = await unitOfWork
    .tables<Tables>()
    .selectFrom("staffing.staffingDemand")
    .select([
      "id",
      "projectId",
      "roleId",
      "startDate",
      "endDate",
      "mode",
      "value",
      "priority",
      "notes",
      "status",
      "version",
    ])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", staffingDemandId)
    .forUpdate()
    .executeTakeFirst();
  if (!demand) throw new AppError("NOT_FOUND");
  return demand;
}
type Demand = Awaited<ReturnType<typeof lockDemand>>;

function requireOpen(demand: Demand, version: number): void {
  requireVersion(demand, version);
  if (demand.status !== "open") {
    throw new AppError("WRONG_STATUS", { status: demand.status });
  }
}

const updateStaffingDemand = handleCommand(
  staffing.updateStaffingDemand,
  async ({ unitOfWork, actor }, { staffingDemandId, version, ...input }) => {
    const demand = await lockDemand(unitOfWork, actor, staffingDemandId);
    const { effort, ...fields } = input;
    if (fields.roleId) await requireRole(unitOfWork, fields.roleId);
    requireOpen(demand, version);
    if (effort) await requireCapacity(unitOfWork, effort);
    await unitOfWork
      .tables<Tables>()
      .updateTable("staffing.staffingDemand")
      .set({ ...fields, ...effort, version: version + 1 })
      .where("orgId", "=", unitOfWork.organizationId)
      .where("id", "=", staffingDemandId)
      .execute();
    return {
      result: { staffingDemandId },
      versions: { [staffingDemandId]: version + 1 },
      audit: {
        targetIds: [staffingDemandId, demand.projectId],
        changes: markChanged(input),
      },
    };
  },
);

const cancelStaffingDemand = handleCommand(
  staffing.cancelStaffingDemand,
  async ({ unitOfWork, actor }, { staffingDemandId, version }) => {
    const demand = await lockDemand(unitOfWork, actor, staffingDemandId);
    requireOpen(demand, version);
    await unitOfWork
      .tables<Tables>()
      .updateTable("staffing.staffingDemand")
      .set({ status: "cancelled", version: version + 1 })
      .where("orgId", "=", unitOfWork.organizationId)
      .where("id", "=", staffingDemandId)
      .execute();
    return {
      result: { staffingDemandId },
      versions: { [staffingDemandId]: version + 1 },
      audit: {
        targetIds: [staffingDemandId, demand.projectId],
        changes: { status: { from: "open", to: "cancelled" } },
      },
    };
  },
);

export const needCommands = [
  createStaffingDemand,
  updateStaffingDemand,
  cancelStaffingDemand,
];
