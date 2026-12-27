import { people } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import {
  AppError,
  handleCommand,
  type MemberActor,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { createWithId, markChanged, requireVersion } from "../../shared/public";
import { lockResources } from "./profiles";
import type { Tables } from "./tables";

const requestTimeOff = handleCommand(
  people.requestTimeOff,
  async ({ unitOfWork, actor }, { timeOffId, ...fields }) => {
    const { personId } = actor.membership;
    await lockResources(unitOfWork, [personId]);
    await createWithId(
      unitOfWork
        .tables<Tables>()
        .insertInto("people.timeOff")
        .values({ id: timeOffId, orgId: unitOfWork.organizationId, personId, ...fields })
        .execute(),
      { table: "time_off", field: "timeOffId" },
    );
    return {
      result: { timeOffId },
      versions: { [timeOffId]: 1 },
      audit: { targetIds: [timeOffId, personId], changes: markChanged(fields) },
    };
  },
);

/**
 * The time off, for the person themselves or somebody who decides about it. The profile is
 * locked first: approved time off changes the capacity that an allocation is checked against.
 */
async function lockTimeOff(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  timeOffId: string,
) {
  const organizationId = unitOfWork.organizationId;
  const find = () =>
    unitOfWork
      .tables<Tables>()
      .selectFrom("people.timeOff")
      .select(["id", "personId", "startDate", "endDate", "status", "version"])
      .where("orgId", "=", organizationId)
      .where("id", "=", timeOffId)
      .executeTakeFirst();
  const found = await find();
  const about = { organizationId, ...(found ? { personId: found.personId } : {}) };
  const mayDecide = can(actor, "people.timeoff.approve", about);
  if (!found || !(mayDecide || can(actor, "people.timeoff.request", about))) {
    throw new AppError("NOT_FOUND");
  }
  await lockResources(unitOfWork, [found.personId]);
  const current = await find();
  if (!current) throw new AppError("NOT_FOUND");
  return current;
}

async function setStatus(
  unitOfWork: UnitOfWork,
  { id, personId, version }: { id: string; personId: string; version: number },
  status: "approved" | "cancelled",
) {
  await unitOfWork
    .tables<Tables>()
    .updateTable("people.timeOff")
    .set({ status, version: version + 1 })
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", id)
    .execute();
  return {
    result: { timeOffId: id },
    versions: { [id]: version + 1 },
    audit: { targetIds: [id, personId], changes: { status: { to: status } } },
  };
}

const approveTimeOff = handleCommand(
  people.approveTimeOff,
  async ({ unitOfWork, actor }, { timeOffId, version }) => {
    const current = await lockTimeOff(unitOfWork, actor, timeOffId);
    requireVersion(current, version);
    if (current.status !== "pending") {
      throw new AppError("WRONG_STATUS", { status: current.status });
    }
    return setStatus(unitOfWork, current, "approved");
  },
);

const cancelTimeOff = handleCommand(
  people.cancelTimeOff,
  async ({ unitOfWork, actor }, { timeOffId, version }) => {
    const current = await lockTimeOff(unitOfWork, actor, timeOffId);
    requireVersion(current, version);
    if (current.status === "cancelled") {
      throw new AppError("WRONG_STATUS", { status: current.status });
    }
    return setStatus(unitOfWork, current, "cancelled");
  },
);

export const timeOffCommands = [requestTimeOff, approveTimeOff, cancelTimeOff];
