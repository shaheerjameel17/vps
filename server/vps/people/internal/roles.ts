import { people } from "@vps/contracts";
import {
  AppError,
  handleCommand,
  handleQuery,
  violates,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { createWithId, markChanged } from "../../shared/public";
import { lockResources, requireEditor } from "./profiles";
import type { Tables } from "./tables";

async function orNameInUse<Result>(write: Promise<Result>): Promise<Result> {
  try {
    return await write;
  } catch (error) {
    if (violates(error, "role_org_id_name_key")) throw new AppError("NAME_IN_USE");
    throw error;
  }
}

/** Refuses an id that is no role of this organization. */
export async function requireRole(unitOfWork: UnitOfWork, roleId: string): Promise<void> {
  const role = await unitOfWork
    .tables<Tables>()
    .selectFrom("people.role")
    .select("id")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", roleId)
    .executeTakeFirst();
  if (!role) throw new AppError("NOT_FOUND");
}

const createRole = handleCommand(
  people.createRole,
  async ({ unitOfWork, actor }, { roleId, name }) => {
    requireEditor(actor, unitOfWork);
    const orgId = unitOfWork.organizationId;
    await orNameInUse(
      createWithId(
        unitOfWork
          .tables<Tables>()
          .insertInto("people.role")
          .values({ id: roleId, orgId, name })
          .execute(),
        { table: "role", field: "roleId" },
      ),
    );
    return {
      result: { roleId },
      audit: { targetIds: [roleId], changes: { name: { to: name } } },
    };
  },
);

const renameRole = handleCommand(
  people.renameRole,
  async ({ unitOfWork, actor }, { roleId, name }) => {
    requireEditor(actor, unitOfWork);
    const renamed = await orNameInUse(
      unitOfWork
        .tables<Tables>()
        .updateTable("people.role")
        .set({ name })
        .where("orgId", "=", unitOfWork.organizationId)
        .where("id", "=", roleId)
        .returning("id")
        .executeTakeFirst(),
    );
    if (!renamed) throw new AppError("NOT_FOUND");
    return {
      result: { roleId },
      audit: { targetIds: [roleId], changes: { name: { to: name } } },
    };
  },
);

const setPrimaryRole = handleCommand(
  people.setPrimaryRole,
  async ({ unitOfWork, actor }, { personId, roleId }) => {
    requireEditor(actor, unitOfWork);
    if (roleId !== null) await requireRole(unitOfWork, roleId);
    await lockResources(unitOfWork, [personId]);
    await unitOfWork
      .tables<Tables>()
      .updateTable("people.resourceProfile")
      .set({ primaryRoleId: roleId })
      .where("orgId", "=", unitOfWork.organizationId)
      .where("id", "=", personId)
      .execute();
    return {
      result: { personId },
      audit: { targetIds: [personId], changes: markChanged({ primaryRole: roleId }) },
    };
  },
);

const roles = handleQuery(people.roles, async ({ unitOfWork, actor }) => {
  requireEditor(actor, unitOfWork);
  const items = await unitOfWork
    .tables<Tables>()
    .selectFrom("people.role")
    .select(["id", "name"])
    .where("orgId", "=", unitOfWork.organizationId)
    .orderBy("name")
    .execute();
  return { items };
});

export const roleCommands = [createRole, renameRole, setPrimaryRole];
export const roleQueries = [roles];
