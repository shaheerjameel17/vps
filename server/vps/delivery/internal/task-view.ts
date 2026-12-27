import { delivery } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import {
  AppError,
  handleQuery,
  pageBy,
  type Clock,
  type MemberActor,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { dateIn, isOverdue } from "@vps/domain";
import { sql } from "kysely";
import { colleagueFor, inScope } from "./scope";
import type { Tables } from "./tables";

/** A deleted task can come back for this long (DOM-004 §3). */
export const restorableDays = 30;
const closed = ["done", "cancelled"];

type Context = { unitOfWork: UnitOfWork; actor: MemberActor; clock: Clock };

/**
 * On a project that the actor may see. A Member changes what they made or were given
 * (DOM-009 §4: "own and assigned items"); a wider role changes everything.
 */
export function isOwnTask(
  actor: MemberActor,
  { organizationId }: UnitOfWork,
  task: { assigneeId: string | null; createdBy: string },
): boolean {
  const { personId } = actor.membership;
  return (
    can(actor, "delivery.work.edit", { organizationId }) ||
    task.assigneeId === personId ||
    task.createdBy === personId
  );
}

/** The tasks on projects in the actor's scope. */
const selectTasks = ({ unitOfWork, actor }: Context) =>
  unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.taskList as task")
    .innerJoin("delivery.project as project", (join) =>
      join
        .onRef("project.orgId", "=", "task.orgId")
        .onRef("project.id", "=", "task.projectId"),
    )
    .leftJoin("tenancy.personDirectory as assignee", (join) =>
      join
        .onRef("assignee.orgId", "=", "task.orgId")
        .onRef("assignee.id", "=", "task.assigneeId"),
    )
    .select([
      "task.id",
      "task.publicId",
      "task.number",
      "task.title",
      "task.status",
      "task.priority",
      "task.assigneeId",
      "task.createdBy",
      "task.startDate",
      "task.dueDate",
      "task.estimateMinutes",
      "task.version",
      "task.dueOrder",
      "task.statusOrder",
      "task.priorityOrder",
      "assignee.publicId as assigneePublicId",
      "assignee.fullName as assigneeName",
      "project.id as projectId",
      "project.publicId as projectPublicId",
      "project.code",
      "project.name as projectName",
      "project.schedulingTimezone as timeZone",
    ])
    .where("task.orgId", "=", unitOfWork.organizationId)
    .where(inScope(unitOfWork, actor, "delivery.work.edit"));
type TaskRow = Awaited<ReturnType<ReturnType<typeof selectTasks>["execute"]>>[number];

function viewFor({ unitOfWork, actor, clock }: Context) {
  const colleague = colleagueFor(actor, unitOfWork);
  const now = clock.now();
  const days = new Map<string, string>();
  const todayIn = (timeZone: string) => {
    const today = days.get(timeZone) ?? dateIn(timeZone, now);
    days.set(timeZone, today);
    return today;
  };
  return (row: TaskRow) => ({
    id: row.id,
    publicId: row.publicId,
    key: `${row.code}-${row.number}`,
    title: row.title,
    status: row.status as "todo",
    priority: row.priority as "none",
    assignee:
      row.assigneeId && row.assigneePublicId && row.assigneeName
        ? colleague({
            id: row.assigneeId,
            publicId: row.assigneePublicId,
            fullName: row.assigneeName,
          })
        : null,
    startDate: row.startDate,
    dueDate: row.dueDate,
    estimateMinutes: row.estimateMinutes,
    isOverdue:
      !closed.includes(row.status) && isOverdue(row.dueDate, todayIn(row.timeZone)),
    canEdit: isOwnTask(actor, unitOfWork, row),
    project: {
      id: row.projectId,
      publicId: row.projectPublicId,
      code: row.code,
      name: row.projectName,
    },
    version: row.version,
  });
}

/** The task as whoever asks may see it. */
export async function readTask(context: Context, taskId: string) {
  const row = await selectTasks(context).where("task.id", "=", taskId).executeTakeFirst();
  return row ? viewFor(context)(row) : null;
}

const sortColumns = {
  number: "number",
  title: "title",
  status: "statusOrder",
  priority: "priorityOrder",
  dueDate: "dueOrder",
} as const;

/** A filter on a person is for somebody who may know the id. */
async function requireKnown({ unitOfWork, actor }: Context, personId: string) {
  const { organizationId } = unitOfWork;
  if (!can(actor, "people.profile.edit", { organizationId, personId })) {
    throw new AppError("FORBIDDEN");
  }
  const person = await unitOfWork
    .tables<Tables>()
    .selectFrom("tenancy.personDirectory")
    .select("id")
    .where("orgId", "=", organizationId)
    .where("id", "=", personId)
    .executeTakeFirst();
  if (!person) throw new AppError("NOT_FOUND");
}

const tasks = handleQuery(delivery.tasks, async (context, input) => {
  const { unitOfWork, actor } = context;
  const project = await unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.project as project")
    .select("project.id")
    .where(inScope(unitOfWork, actor, "delivery.work.edit"))
    .where("project.publicId", "=", input.publicId)
    .executeTakeFirst();
  if (!project) throw new AppError("NOT_FOUND");
  const { status, category, priority, assignee, assigneeId } = input;
  if (assigneeId !== undefined) await requireKnown(context, assigneeId);
  const column = sortColumns[input.sort.replace("-", "") as keyof typeof sortColumns];
  const page = pageBy({ value: `task.${column}`, id: "task.id" }, input);
  const rows = await selectTasks(context)
    .where("task.projectId", "=", project.id)
    .$if(status !== undefined, (query) => query.where("task.status", "=", status ?? ""))
    .$if(category !== undefined, (query) =>
      query.where("task.status", category === "closed" ? "in" : "not in", closed),
    )
    .$if(priority !== undefined, (query) =>
      query.where("task.priority", "=", priority ?? ""),
    )
    .$if(assignee === "me", (query) =>
      query.where("task.assigneeId", "=", actor.membership.personId),
    )
    .$if(assignee === "nobody", (query) => query.where("task.assigneeId", "is", null))
    .$if(assigneeId !== undefined, (query) =>
      query.where("task.assigneeId", "=", assigneeId ?? null),
    )
    .where(page.condition)
    .orderBy(`task.${column}`, page.direction)
    .orderBy("task.id", page.direction)
    .limit(page.limit)
    .execute();
  return page.toPage(rows, (row) => [String(row[column]), row.id], viewFor(context));
});

const task = handleQuery(delivery.task, async (context, { publicId }) => {
  const row = await selectTasks(context)
    .select("task.description")
    .where("task.publicId", "=", publicId)
    .executeTakeFirst();
  if (!row) throw new AppError("NOT_FOUND");
  return { ...viewFor(context)(row), description: row.description };
});

const myTasks = handleQuery(delivery.myTasks, async (context, input) => {
  const page = pageBy(
    { value: "task.dueOrder", id: "task.id" },
    { ...input, sort: "dueDate" },
  );
  const rows = await selectTasks(context)
    .where("task.assigneeId", "=", context.actor.membership.personId)
    .where("task.status", "not in", closed)
    .where("project.status", "not in", ["completed", "cancelled"])
    .where(page.condition)
    .orderBy("task.dueOrder")
    .orderBy("task.id")
    .limit(page.limit)
    .execute();
  return page.toPage(rows, (row) => [String(row.dueOrder), row.id], viewFor(context));
});

const taskByKey = handleQuery(delivery.taskByKey, async (context, { key }) => {
  const end = key.lastIndexOf("-");
  const row = await selectTasks(context)
    .where("project.code", "=", key.slice(0, end))
    // As text: a number too long for the column is simply not there.
    .where(sql<boolean>`task.number::text = ${key.slice(end + 1)}`)
    .executeTakeFirst();
  if (!row) throw new AppError("NOT_FOUND");
  return { publicId: row.publicId };
});

/** Open tasks of a project, to count or to compare with its dates. */
export const openTasksOf = (unitOfWork: UnitOfWork, projectId: string) =>
  unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.taskList as task")
    .where("task.orgId", "=", unitOfWork.organizationId)
    .where("task.projectId", "=", projectId)
    .where("task.status", "not in", closed);

export const taskQueries = [tasks, task, myTasks, taskByKey];
