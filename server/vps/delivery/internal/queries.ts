import { delivery } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import {
  AppError,
  handleQuery,
  pageBy,
  type MemberActor,
  type RegisteredQuery,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { dateIn } from "@vps/domain";
import { sql } from "kysely";
import type { DeliveryPorts } from "./ports";
import { colleagueFor, inScope } from "./scope";
import type { Tables } from "./tables";
import { openTasksOf } from "./task-view";

const closed = ["completed", "cancelled"];

/** Tentative and committed projects of each client that has any. */
export async function countOpenProjects(
  unitOfWork: UnitOfWork,
  clientIds: readonly string[],
): Promise<Map<string, number>> {
  if (clientIds.length === 0) return new Map();
  const rows = await unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.project")
    .select(["clientId", sql<number>`count(*)::int`.as("count")])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("clientId", "in", clientIds)
    .where("status", "not in", closed)
    .groupBy("clientId")
    .execute();
  return new Map(rows.map(({ clientId, count }) => [clientId ?? "", count]));
}

/** The projects in the actor's scope, with the names that belong to them. */
function selectProjects(unitOfWork: UnitOfWork, actor: MemberActor) {
  return unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.project as project")
    .innerJoin("tenancy.personDirectory as manager", (join) =>
      join
        .onRef("manager.orgId", "=", "project.orgId")
        .onRef("manager.id", "=", "project.projectManagerId"),
    )
    .leftJoin("clients.clientDirectory as client", (join) =>
      join
        .onRef("client.orgId", "=", "project.orgId")
        .onRef("client.id", "=", "project.clientId"),
    )
    .select([
      "project.id",
      "project.publicId",
      "project.code",
      "project.name",
      "project.type",
      "project.status",
      "project.probability",
      "project.billingModel",
      "project.startDate",
      "project.endDate",
      "project.version",
      "project.projectManagerId",
      "manager.publicId as managerPublicId",
      "manager.fullName as managerName",
      "project.clientId",
      "client.publicId as clientPublicId",
      "client.name as clientName",
    ])
    .where(inScope(unitOfWork, actor, "delivery.work.edit"));
}
type ProjectRow = Awaited<
  ReturnType<ReturnType<typeof selectProjects>["execute"]>
>[number];

function viewFor(actor: MemberActor, unitOfWork: UnitOfWork) {
  const colleague = colleagueFor(actor, unitOfWork);
  const { organizationId } = unitOfWork;
  const mayOpenClients = can(actor, "clients.manage", { organizationId });
  return ({
    projectManagerId,
    managerPublicId,
    managerName,
    clientId,
    clientPublicId,
    clientName,
    ...row
  }: ProjectRow) => ({
    ...row,
    type: row.type as "client",
    status: row.status as "active",
    billingModel: row.billingModel as "retainer",
    probability: row.status === "tentative" ? row.probability : null,
    projectManager: colleague({
      id: projectManagerId,
      publicId: managerPublicId,
      fullName: managerName,
    }),
    client:
      clientId === null || clientPublicId === null || clientName === null
        ? null
        : mayOpenClients
          ? { id: clientId, publicId: clientPublicId, name: clientName }
          : { name: clientName },
  });
}

const projects = handleQuery(delivery.projects, async ({ unitOfWork, actor }, input) => {
  const { status, category, clientId } = input;
  if (clientId !== undefined) await requireClient(unitOfWork, actor, clientId);
  const field = input.sort.replace("-", "") as "name";
  const page = pageBy({ value: `project.${field}`, id: "project.id" }, input);
  const rows = await selectProjects(unitOfWork, actor)
    .$if(status !== undefined, (query) =>
      query.where("project.status", "=", status ?? ""),
    )
    .$if(category !== undefined, (query) =>
      query.where("project.status", category === "closed" ? "in" : "not in", closed),
    )
    .$if(clientId !== undefined, (query) =>
      query.where("project.clientId", "=", clientId ?? null),
    )
    .where(page.condition)
    .orderBy(`project.${field}`, page.direction)
    .orderBy("project.id", page.direction)
    .limit(page.limit)
    .execute();
  return page.toPage(rows, (row) => [row[field], row.id], viewFor(actor, unitOfWork));
});

/** A filter on a client is for somebody who may know that the client exists. */
async function requireClient(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  clientId: string,
) {
  const { organizationId } = unitOfWork;
  if (!can(actor, "clients.manage", { organizationId })) throw new AppError("FORBIDDEN");
  const client = await unitOfWork
    .tables<Tables>()
    .selectFrom("clients.clientDirectory")
    .select("id")
    .where("orgId", "=", organizationId)
    .where("id", "=", clientId)
    .executeTakeFirst();
  if (!client) throw new AppError("NOT_FOUND");
}

const project = handleQuery(
  delivery.project,
  async ({ unitOfWork, actor, clock }, { publicId }) => {
    const row = await selectProjects(unitOfWork, actor)
      .select([
        "project.schedulingTimezone as timeZone",
        "project.currency",
        "project.defaultRevisionAllowance",
        "project.defaultBillable",
        "project.statusReason",
      ])
      .where("project.publicId", "=", publicId)
      .executeTakeFirst();
    if (!row) throw new AppError("NOT_FOUND");
    const members = await unitOfWork
      .tables<Tables>()
      .selectFrom("delivery.projectMember as member")
      .innerJoin("tenancy.personDirectory as person", (join) =>
        join
          .onRef("person.orgId", "=", "member.orgId")
          .onRef("person.id", "=", "member.personId"),
      )
      .select(["person.id", "person.publicId", "person.fullName"])
      .where("member.orgId", "=", unitOfWork.organizationId)
      .where("member.projectId", "=", row.id)
      .where("member.removedAt", "is", null)
      .orderBy("person.fullName")
      .orderBy("person.id")
      .execute();
    const { timeZone, currency, defaultRevisionAllowance, defaultBillable, ...rest } =
      row;
    const { statusReason, ...summary } = rest;
    return {
      ...viewFor(actor, unitOfWork)(summary),
      timeZone,
      currency,
      defaultRevisionAllowance,
      defaultBillable,
      statusReason,
      members: members.map(colleagueFor(actor, unitOfWork)),
      today: dateIn(timeZone, clock.now()),
    };
  },
);

const createConsequences = ({ findConflicts, listAllocations }: DeliveryPorts) =>
  handleQuery(
    delivery.projectConsequences,
    async ({ unitOfWork, actor, clock }, { publicId }) => {
      const row = await unitOfWork
        .tables<Tables>()
        .selectFrom("delivery.project as project")
        .select(["project.id", "project.status", "project.schedulingTimezone"])
        .where(inScope(unitOfWork, actor, "delivery.project.manage"))
        .where("project.publicId", "=", publicId)
        .executeTakeFirst();
      if (!row) throw new AppError("NOT_FOUND");
      const today = dateIn(row.schedulingTimezone, clock.now());
      const tasks = await openTasksOf(unitOfWork, row.id)
        .select(sql<number>`count(*)::int`.as("count"))
        .executeTakeFirst();
      return {
        openTasks: tasks?.count ?? 0,
        conflicts:
          row.status === "tentative"
            ? await findConflicts(unitOfWork, row.id, { lock: false })
            : [],
        ending: closed.includes(row.status)
          ? []
          : await listAllocations(unitOfWork, row.id, today),
      };
    },
  );

export const createProjectQueries = (ports: DeliveryPorts): RegisteredQuery[] => [
  projects,
  project,
  createConsequences(ports),
];
