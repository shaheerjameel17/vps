import { delivery } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import {
  AppError,
  handleCommand,
  newPublicId,
  type AuditChanges,
  type Clock,
  type MemberActor,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { projectCategory, type ProjectStatus } from "@vps/domain";
import { sql, type Updateable } from "kysely";
import { requireActivePerson } from "../../people/public";
import { createWithId, markChanged } from "../../shared/public";
import { addMember } from "./members";
import { inScope } from "./scope";
import type { Tables } from "./tables";
import { isOwnTask, readTask, restorableDays } from "./task-view";

type Context = { unitOfWork: UnitOfWork; actor: MemberActor; clock: Clock };

/** The tasks of a closed project stay as they are, until it is reopened. */
function requireOpenProject(status: string): void {
  if (projectCategory(status as ProjectStatus) === "closed") {
    throw new AppError("WRONG_STATUS", { status });
  }
}

/**
 * Somebody who may not know a colleague's id (GOV-006 D-081) gives a task to themselves only.
 * Every other id gets the same answer, so that nothing can be learned from it.
 */
async function requireAssignee(
  { unitOfWork, actor }: Context,
  personId: string,
): Promise<void> {
  const { organizationId } = unitOfWork;
  if (!can(actor, "people.profile.edit", { organizationId, personId })) {
    throw new AppError("FORBIDDEN");
  }
  await requireActivePerson(unitOfWork, personId);
}

const createTask = handleCommand(
  delivery.createTask,
  async (context, { taskId, projectId, ...fields }) => {
    const { unitOfWork, actor } = context;
    // Raising the counter also holds the project: two tasks never get the same number.
    const project = await unitOfWork
      .tables<Tables>()
      .updateTable("delivery.project as project")
      .set({ lastTaskNumber: sql`last_task_number + 1` })
      .where(inScope(unitOfWork, actor, "delivery.work.edit"))
      .where("project.id", "=", projectId)
      .returning(["project.code", "project.status", "project.lastTaskNumber as number"])
      .executeTakeFirst();
    if (!project) throw new AppError("NOT_FOUND");
    const { assigneeId } = fields;
    if (assigneeId) await requireAssignee(context, assigneeId);
    requireOpenProject(project.status);
    const publicId = newPublicId();
    await createWithId(
      unitOfWork
        .tables<Tables>()
        .insertInto("delivery.task")
        .values({
          ...fields,
          id: taskId,
          orgId: unitOfWork.organizationId,
          projectId,
          publicId,
          number: project.number,
          createdBy: actor.membership.personId,
        })
        .execute(),
      { table: "task", field: "taskId" },
    );
    if (assigneeId) await addMember(unitOfWork, projectId, assigneeId);
    return {
      result: { taskId, publicId, key: `${project.code}-${project.number}` },
      versions: { [taskId]: 1 },
      audit: { targetIds: [taskId, projectId], changes: markChanged(fields) },
    };
  },
);

type TaskInput = { taskId: string; version: number };

/** Locks a task that the actor may change. The project comes first (DOM-010 §5). */
async function lockTask(
  { unitOfWork, actor, clock }: Context,
  { taskId, version }: TaskInput,
  { withDeleted = false } = {},
) {
  const tables = unitOfWork.tables<Tables>();
  const project = await tables
    .selectFrom("delivery.project as project")
    .select(["project.id", "project.status"])
    .where(inScope(unitOfWork, actor, "delivery.work.edit"))
    .where("project.id", "=", (query) =>
      query
        .selectFrom("delivery.task")
        .select("projectId")
        .where("orgId", "=", unitOfWork.organizationId)
        .where("id", "=", taskId),
    )
    .forShare()
    .executeTakeFirst();
  if (!project) throw new AppError("NOT_FOUND");
  const task = await tables
    .selectFrom("delivery.task")
    .select([
      "id",
      "status",
      "assigneeId",
      "createdBy",
      "startDate",
      "dueDate",
      "deletedAt",
      "version",
    ])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", taskId)
    .$if(!withDeleted, (query) => query.where("deletedAt", "is", null))
    .forUpdate()
    .executeTakeFirst();
  if (!task) throw new AppError("NOT_FOUND");
  if (!isOwnTask(actor, unitOfWork, task)) throw new AppError("FORBIDDEN");
  return {
    task,
    projectId: project.id,
    /** After every other record is found, so that a refusal never hides a missing one. */
    requireCurrent: async () => {
      if (task.version !== version) {
        const current = await readTask({ unitOfWork, actor, clock }, taskId);
        throw new AppError("VERSION_CONFLICT", { current });
      }
      requireOpenProject(project.status);
    },
    save: async (values: Updateable<Tables["delivery.task"]>, changes: AuditChanges) => {
      await tables
        .updateTable("delivery.task")
        .set({ ...values, version: version + 1 })
        .where("orgId", "=", unitOfWork.organizationId)
        .where("id", "=", taskId)
        .execute();
      return {
        result: { taskId },
        versions: { [taskId]: version + 1 },
        audit: { targetIds: [taskId, project.id], changes },
      };
    },
  };
}

const updateTask = handleCommand(
  delivery.updateTask,
  async (context, { taskId, version, ...fields }) => {
    const { task, requireCurrent, save } = await lockTask(context, { taskId, version });
    await requireCurrent();
    const { startDate = task.startDate, dueDate = task.dueDate } = fields;
    if (startDate && dueDate && dueDate < startDate) {
      const message = "The due date cannot be before the start.";
      throw new AppError("VALIDATION_FAILED", { issues: [{ path: "dueDate", message }] });
    }
    return save(fields, markChanged(fields));
  },
);

const assignTask = handleCommand(
  delivery.assignTask,
  async (context, { assigneeId, ...input }) => {
    const { task, projectId, requireCurrent, save } = await lockTask(context, input);
    if (assigneeId) await requireAssignee(context, assigneeId);
    await requireCurrent();
    if (assigneeId) await addMember(context.unitOfWork, projectId, assigneeId);
    return save(
      { assigneeId },
      { assigneeId: { from: task.assigneeId, to: assigneeId } },
    );
  },
);

const changeTaskStatus = handleCommand(
  delivery.changeTaskStatus,
  async (context, { status, ...input }) => {
    const { task, requireCurrent, save } = await lockTask(context, input);
    await requireCurrent();
    if (task.status === "cancelled") {
      throw new AppError("WRONG_STATUS", { status: task.status });
    }
    return save({ status }, { status: { from: task.status, to: status } });
  },
);

const deleteTask = handleCommand(delivery.deleteTask, async (context, input) => {
  const { requireCurrent, save } = await lockTask(context, input);
  await requireCurrent();
  return save({ deletedAt: context.clock.now() }, { deleted: { to: true } });
});

const restoreTask = handleCommand(delivery.restoreTask, async (context, input) => {
  const { task, requireCurrent, save } = await lockTask(context, input, {
    withDeleted: true,
  });
  if (task.deletedAt) {
    const age = context.clock.now().getTime() - new Date(task.deletedAt).getTime();
    if (age > restorableDays * 86_400_000) throw new AppError("NOT_FOUND");
    await requireCurrent();
    return save({ deletedAt: null }, { deleted: { to: false } });
  }
  await requireCurrent();
  if (task.status !== "cancelled") {
    throw new AppError("WRONG_STATUS", { status: task.status });
  }
  return save({ status: "todo" }, { status: { from: "cancelled", to: "todo" } });
});

export const taskCommands = [
  createTask,
  updateTask,
  assignTask,
  changeTaskStatus,
  deleteTask,
  restoreTask,
];
