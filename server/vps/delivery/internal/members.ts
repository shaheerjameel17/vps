import { delivery } from "@vps/contracts";
import { AppError, handleCommand, type UnitOfWork } from "@vps/server-platform/kernel";
import { requireActivePerson } from "../../people/public";
import { lockProject } from "./scope";
import type { Tables } from "./tables";

/** Whoever is given work on a project may see it (DOM-009 §3). */
export async function addMember(
  unitOfWork: UnitOfWork,
  projectId: string,
  personId: string,
): Promise<void> {
  await unitOfWork
    .tables<Tables>()
    .insertInto("delivery.projectMember")
    .values({ orgId: unitOfWork.organizationId, projectId, personId })
    .onConflict((conflict) =>
      conflict
        .columns(["orgId", "projectId", "personId"])
        .doUpdateSet({ removedAt: null })
        .where("delivery.projectMember.removedAt", "is not", null),
    )
    .execute();
}

const addProjectMember = handleCommand(
  delivery.addProjectMember,
  async ({ unitOfWork, actor }, { projectId, personId }) => {
    await lockProject(unitOfWork, actor, "delivery.project.manage", projectId);
    await requireActivePerson(unitOfWork, personId);
    await addMember(unitOfWork, projectId, personId);
    return {
      result: { projectId },
      audit: { targetIds: [projectId, personId], changes: { member: { to: true } } },
    };
  },
);

const removeProjectMember = handleCommand(
  delivery.removeProjectMember,
  async ({ unitOfWork, actor, clock }, { projectId, personId }) => {
    await lockProject(unitOfWork, actor, "delivery.project.manage", projectId);
    const removed = await unitOfWork
      .tables<Tables>()
      .updateTable("delivery.projectMember")
      .set({ removedAt: clock.now() })
      .where("orgId", "=", unitOfWork.organizationId)
      .where("projectId", "=", projectId)
      .where("personId", "=", personId)
      .where("removedAt", "is", null)
      .returning("personId")
      .executeTakeFirst();
    if (!removed) throw new AppError("NOT_FOUND");
    return {
      result: { projectId },
      audit: { targetIds: [projectId, personId], changes: { member: { to: false } } },
    };
  },
);

export const memberCommands = [addProjectMember, removeProjectMember];
