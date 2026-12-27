import { staffing } from "@vps/contracts";
import {
  AppError,
  handleCommand,
  type AuditChanges,
  type MemberActor,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { endingOn, projectCategory, type Effort, type EffortMode } from "@vps/domain";
import type { Updateable } from "kysely";
import { addMember, holdProjectStatus } from "../../delivery/public";
import { lockResources, todayOf } from "../../people/public";
import {
  createWithId,
  markChanged,
  requireEverywhere,
  requireVersion,
} from "../../shared/public";
import { assess, policyOf, settle } from "./check";
import { fullCapacity } from "./ending";
import {
  selectAllocations,
  toAllocation,
  type Acknowledgement,
  type SelectedAllocation,
} from "./load";
import type { Tables } from "./tables";

/** The need that an allocation fills. One of another project is as good as none (I-STF-3). */
async function requireDemand(
  unitOfWork: UnitOfWork,
  { demandId, projectId }: { demandId: string; projectId: string },
) {
  const demand = await unitOfWork
    .tables<Tables>()
    .selectFrom("staffing.staffingDemand")
    .select(["id", "roleId", "status"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("projectId", "=", projectId)
    .where("id", "=", demandId)
    .executeTakeFirst();
  if (!demand) throw new AppError("NOT_FOUND");
  return demand;
}

/**
 * The same need, with the organization's policy and the person's other work on these dates. One
 * statement for all of it: no command takes more than an allocation for a need (ARC-003 §5).
 * To be read only after the person is locked.
 */
async function requireDemandWithWork(
  unitOfWork: UnitOfWork,
  demandId: string,
  {
    personId,
    projectId,
    startDate,
    endDate,
  }: Effort & Record<"personId" | "projectId", string>,
) {
  const rows = await unitOfWork
    .tables<Tables>()
    .selectFrom("staffing.staffingDemand as demand")
    .leftJoin(
      selectAllocations(unitOfWork, {
        personIds: [personId],
        dates: { startDate, endDate },
      }).as("other"),
      (join) => join.onTrue(),
    )
    .selectAll("other")
    .select([
      "demand.roleId as demandRoleId",
      "demand.status as demandStatus",
      policyOf(unitOfWork).as("policy"),
    ])
    .where("demand.orgId", "=", unitOfWork.organizationId)
    .where("demand.projectId", "=", projectId)
    .where("demand.id", "=", demandId)
    .execute();
  const [first] = rows;
  if (!first) throw new AppError("NOT_FOUND");
  return {
    roleId: first.demandRoleId,
    status: first.demandStatus,
    policy: first.policy,
    // Without other work there is one row, with nothing in these columns.
    others: rows
      .filter((row): row is typeof row & SelectedAllocation => row.id !== null)
      .map(toAllocation),
  };
}

function requireOpen(status: string): void {
  if (projectCategory(status as "active") === "closed" || status === "cancelled") {
    throw new AppError("WRONG_STATUS", { status });
  }
}

/** The person's own role now. The allocation keeps it when theirs changes later. */
const primaryRoleOf = (unitOfWork: UnitOfWork, personId: string) =>
  unitOfWork
    .tables<Tables>()
    .selectFrom("people.resourceDirectory")
    .select("primaryRoleId")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", personId);

const allocateResource = handleCommand(
  staffing.allocateResource,
  async ({ unitOfWork, actor, clock }, { allocationId, ...input }) => {
    requireEverywhere(actor, "staffing.allocation.manage", unitOfWork);
    const { personId, projectId, staffingDemandId, overallocationAck: ack } = input;
    const { startDate, endDate, mode, value } = input;
    const effort: Effort = { startDate, endDate, mode, value };
    // The locks come in the order of DOM-010 §5: the project, then the person.
    const project = await holdProjectStatus(unitOfWork, projectId);
    await lockResources(unitOfWork, [personId]);
    const demand = staffingDemandId
      ? await requireDemandWithWork(unitOfWork, staffingDemandId, {
          ...effort,
          personId,
          projectId,
        })
      : null;
    requireOpen(project.status);
    if (demand) requireOpen(demand.status);
    const assessment = await assess(unitOfWork, {
      personId,
      effort,
      project,
      others: demand?.others,
    });
    const { overallocationAck, warnings } = await settle(
      {
        unitOfWork,
        actor,
        now: clock.now(),
        ...(demand ? { policy: demand.policy } : {}),
      },
      assessment,
      ack?.reason,
    );
    await createWithId(
      unitOfWork
        .tables<Tables>()
        .insertInto("staffing.allocation")
        .values({
          ...effort,
          id: allocationId,
          orgId: unitOfWork.organizationId,
          resourceId: personId,
          projectId,
          demandId: staffingDemandId,
          roleId: demand?.roleId ?? primaryRoleOf(unitOfWork, personId),
          isBillable: input.isBillable ?? project.defaultBillable,
          overallocationAck: toJson(overallocationAck),
        })
        .execute(),
      { table: "allocation", field: "allocationId" },
    );
    await addMember(unitOfWork, projectId, personId);
    return {
      result: { allocationId },
      versions: { [allocationId]: 1 },
      warnings,
      audit: {
        targetIds: [allocationId, personId, projectId],
        changes: { ...markChanged(effort), ...acknowledged(overallocationAck) },
      },
    };
  },
);

const toJson = (ack: Acknowledgement | null) => (ack ? JSON.stringify(ack) : null);
/** The dates are recorded; the reason stays with the allocation. */
const acknowledged = (ack: Acknowledgement | null): AuditChanges =>
  ack ? { overallocation: { to: ack.conflictingDates } } : {};

type AllocationTable = Tables["staffing.allocation"];

/** The allocation and its project, with the person locked: nobody else plans them now. */
async function lockAllocation(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  { allocationId, version }: { allocationId: string; version: number },
) {
  requireEverywhere(actor, "staffing.allocation.manage", unitOfWork);
  const find = async () => {
    const allocation = await unitOfWork
      .tables<Tables>()
      .selectFrom("staffing.allocation")
      .select([
        "id",
        "resourceId as personId",
        "projectId",
        "demandId as staffingDemandId",
        "startDate",
        "endDate",
        "mode",
        "value",
        "isBillable",
        "overallocationAck",
        "version",
        policyOf(unitOfWork).as("policy"),
      ])
      .where("orgId", "=", unitOfWork.organizationId)
      .where("id", "=", allocationId)
      .where("removedAt", "is", null)
      .executeTakeFirst();
    if (!allocation) throw new AppError("NOT_FOUND");
    return allocation;
  };
  const { policy, ...current } = await find();
  const project = await holdProjectStatus(unitOfWork, current.projectId);
  await lockResources(unitOfWork, [current.personId]);
  const { startDate, endDate, mode, value } = current;
  const effort: Effort = { startDate, endDate, mode: mode as EffortMode, value };
  return {
    project,
    policy,
    current,
    effort,
    ack: current.overallocationAck as Acknowledgement | null,
    /** After every other record is found, so that a refusal never hides a missing one. */
    requireCurrent: () => {
      requireVersion(current, version);
      requireOpen(project.status);
    },
    /**
     * Every change raises the version. So if the row still has it here, nothing changed
     * between the first read and the lock either.
     */
    save: async (values: Updateable<AllocationTable>) => {
      const saved = await unitOfWork
        .tables<Tables>()
        .updateTable("staffing.allocation")
        .set({ ...values, version: version + 1 })
        .where("orgId", "=", unitOfWork.organizationId)
        .where("id", "=", allocationId)
        .where("version", "=", version)
        .returning("id")
        .executeTakeFirst();
      if (saved) return;
      const now = await find();
      requireVersion({ ...now, policy: undefined }, version);
    },
  };
}

const changeAllocation = handleCommand(
  staffing.changeAllocation,
  async ({ unitOfWork, actor, clock }, { allocationId, version, ...input }) => {
    const locked = await lockAllocation(unitOfWork, actor, { allocationId, version });
    const { project, policy, current, requireCurrent, save } = locked;
    const { staffingDemandId, isBillable, overallocationAck: ack } = input;
    const demand = staffingDemandId
      ? await requireDemand(unitOfWork, {
          demandId: staffingDemandId,
          projectId: current.projectId,
        })
      : null;
    requireCurrent();
    if (demand) requireOpen(demand.status);
    const effort = input.effort ?? locked.effort;
    const isChecked = input.effort !== undefined || ack !== undefined;
    const { overallocationAck, warnings } = isChecked
      ? await settle(
          { unitOfWork, actor, now: clock.now(), policy },
          await assess(unitOfWork, {
            personId: current.personId,
            effort,
            project,
            replaces: allocationId,
          }),
          ack?.reason,
        )
      : { overallocationAck: locked.ack, warnings: [] };
    await save({
      ...effort,
      demandId: staffingDemandId,
      roleId: demand?.roleId,
      isBillable,
      overallocationAck: toJson(overallocationAck),
    });
    return {
      result: { allocationId },
      versions: { [allocationId]: version + 1 },
      warnings,
      audit: {
        targetIds: [allocationId, current.personId, current.projectId],
        changes: {
          ...markChanged({ effort: input.effort, staffingDemandId, isBillable }),
          ...(isChecked ? acknowledged(overallocationAck) : {}),
        },
      },
    };
  },
);

const endAllocation = handleCommand(
  staffing.endAllocation,
  async ({ unitOfWork, actor }, { allocationId, version, lastDay }) => {
    const { current, effort, ack, requireCurrent, save } = await lockAllocation(
      unitOfWork,
      actor,
      { allocationId, version },
    );
    requireCurrent();
    if (lastDay >= effort.endDate) {
      throw new AppError("VALIDATION_FAILED", {
        issues: [{ path: "lastDay", message: "Choose a day before the current end." }],
      });
    }
    const capacity = await fullCapacity(unitOfWork, [
      { personId: current.personId, ...effort },
    ]);
    const next = endingOn(effort, lastDay, capacity.get(current.personId) ?? {});
    // Then there is nothing to keep: the allocation is to be removed instead.
    if (!next) throw new AppError("WRONG_STATUS", { status: "not_started" });
    await save({
      ...next,
      overallocationAck: toJson(trimmed(ack, lastDay)),
    });
    return {
      result: { allocationId },
      versions: { [allocationId]: version + 1 },
      audit: {
        targetIds: [allocationId, current.personId, current.projectId],
        changes: { endDate: { from: effort.endDate, to: lastDay } },
      },
    };
  },
);

function trimmed(ack: Acknowledgement | null, lastDay: string): Acknowledgement | null {
  const conflictingDates = ack?.conflictingDates.filter((date) => date <= lastDay) ?? [];
  return ack && conflictingDates.length > 0 ? { ...ack, conflictingDates } : null;
}

const deleteAllocation = handleCommand(
  staffing.deleteAllocation,
  async ({ unitOfWork, actor, clock }, { allocationId, version }) => {
    const { current, effort, requireCurrent, save } = await lockAllocation(
      unitOfWork,
      actor,
      {
        allocationId,
        version,
      },
    );
    requireCurrent();
    const today = await todayOf(unitOfWork, current.personId, clock.now());
    if (effort.startDate <= today) {
      throw new AppError("WRONG_STATUS", { status: "started" });
    }
    await save({ removedAt: clock.now() });
    return {
      result: { allocationId },
      audit: {
        targetIds: [allocationId, current.personId, current.projectId],
        changes: { removed: { to: true } },
      },
    };
  },
);

export const allocationCommands = [
  allocateResource,
  changeAllocation,
  endAllocation,
  deleteAllocation,
];
