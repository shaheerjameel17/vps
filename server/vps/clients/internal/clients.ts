import { clients } from "@vps/contracts";
import { scopeFilter } from "@vps/server-platform/authz";
import { organizationSettings } from "@vps/server-platform/tenancy";
import {
  AppError,
  handleCommand,
  handleQuery,
  newPublicId,
  pageBy,
  violates,
  type MemberActor,
  type RegisteredCommand,
  type RegisteredQuery,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import {
  createWithId,
  markChanged,
  requireEverywhere,
  requireVersion,
} from "../../shared/public";
import type { DB } from "../db/types";

/** What the delivery module supplies, because this one may not import it. */
export type ClientsPorts = {
  /** Tentative and committed projects of each client that has any. */
  countOpenProjects: (
    unitOfWork: UnitOfWork,
    clientIds: readonly string[],
  ) => Promise<Map<string, number>>;
};

async function orCodeInUse<Result>(write: Promise<Result>): Promise<Result> {
  try {
    return await write;
  } catch (error) {
    if (violates(error, "client_org_id_code_key")) throw new AppError("CODE_IN_USE");
    throw error;
  }
}

const createClient = handleCommand(
  clients.createClient,
  async ({ unitOfWork, actor }, { clientId, currency, timeZone, ...fields }) => {
    requireEverywhere(actor, "clients.manage", unitOfWork);
    const { workspaceId } = await organizationSettings(unitOfWork);
    const publicId = newPublicId();
    await orCodeInUse(
      createWithId(
        unitOfWork
          .tables<DB>()
          .insertInto("clients.client")
          .values({
            id: clientId,
            orgId: unitOfWork.organizationId,
            workspaceId,
            publicId,
            defaultCurrency: currency,
            timezone: timeZone,
            ...fields,
          })
          .execute(),
        { table: "client", field: "clientId" },
      ),
    );
    return {
      result: { clientId, publicId },
      versions: { [clientId]: 1 },
      audit: {
        targetIds: [clientId],
        changes: markChanged({ currency, timeZone, ...fields }),
      },
    };
  },
);

const columns = [
  "id",
  "publicId",
  "name",
  "code",
  "status",
  "defaultCurrency as currency",
  "timezone as timeZone",
  "version",
] as const;

/** Locks the client, so that no project opens for it while it is being put away. */
async function lockClient(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  { clientId, version }: { clientId: string; version: number },
) {
  requireEverywhere(actor, "clients.manage", unitOfWork);
  const current = await unitOfWork
    .tables<DB>()
    .selectFrom("clients.client")
    .select(columns)
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", clientId)
    .forUpdate()
    .executeTakeFirst();
  if (!current) throw new AppError("NOT_FOUND");
  requireVersion(current, version);
  return current;
}

const updateClient = handleCommand(
  clients.updateClient,
  async ({ unitOfWork, actor }, { clientId, version, currency, timeZone, ...fields }) => {
    await lockClient(unitOfWork, actor, { clientId, version });
    await orCodeInUse(
      unitOfWork
        .tables<DB>()
        .updateTable("clients.client")
        .set({
          ...fields,
          defaultCurrency: currency,
          timezone: timeZone,
          version: version + 1,
        })
        .where("orgId", "=", unitOfWork.organizationId)
        .where("id", "=", clientId)
        .execute(),
    );
    return {
      result: { clientId },
      versions: { [clientId]: version + 1 },
      audit: {
        targetIds: [clientId],
        changes: markChanged({ currency, timeZone, ...fields }),
      },
    };
  },
);

async function setStatus(
  unitOfWork: UnitOfWork,
  { id, status: from, version }: { id: string; status: string; version: number },
  to: "active" | "archived",
) {
  if (from === to) throw new AppError("WRONG_STATUS", { status: from });
  await unitOfWork
    .tables<DB>()
    .updateTable("clients.client")
    .set({ status: to, version: version + 1 })
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", id)
    .execute();
  return {
    result: { clientId: id },
    versions: { [id]: version + 1 },
    audit: { targetIds: [id], changes: { status: { from, to } } },
  };
}

const createArchiveClient = ({ countOpenProjects }: ClientsPorts) =>
  handleCommand(clients.archiveClient, async ({ unitOfWork, actor }, input) => {
    const current = await lockClient(unitOfWork, actor, input);
    const open = (await countOpenProjects(unitOfWork, [current.id])).get(current.id);
    if (open) throw new AppError("CLIENT_HAS_OPEN_PROJECTS", { openProjects: open });
    return setStatus(unitOfWork, current, "archived");
  });

const restoreClient = handleCommand(
  clients.restoreClient,
  async ({ unitOfWork, actor }, input) =>
    setStatus(unitOfWork, await lockClient(unitOfWork, actor, input), "active"),
);

/**
 * A client that a project is for. It cannot be archived until the end of the transaction.
 * Every caller has the permission for clients or projects of the whole organization.
 */
export async function requireActiveClient(unitOfWork: UnitOfWork, clientId: string) {
  const client = await unitOfWork
    .tables<DB>()
    .selectFrom("clients.client")
    .select(["status", "defaultCurrency as currency", "timezone as timeZone"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", clientId)
    .forShare()
    .executeTakeFirst();
  if (!client) throw new AppError("NOT_FOUND");
  const { status, ...defaults } = client;
  if (status !== "active") throw new AppError("WRONG_STATUS", { status });
  return defaults;
}

const toView = <Row extends { id: string; status: string }>(
  row: Row,
  open: Map<string, number>,
) => ({ ...row, status: row.status as "active", openProjects: open.get(row.id) ?? 0 });

const createQueries = ({ countOpenProjects }: ClientsPorts): RegisteredQuery[] => [
  handleQuery(clients.clients, async ({ unitOfWork, actor }, input) => {
    const { status } = input;
    const value = input.sort.endsWith("code") ? "code" : "name";
    const page = pageBy({ value, id: "id" }, input);
    const rows = await unitOfWork
      .tables<DB>()
      .selectFrom("clients.client")
      .select(columns)
      .where(scopeFilter(actor, "clients.manage", { organization: "orgId" }))
      .$if(status !== undefined, (query) =>
        query.where("status", "=", status ?? "active"),
      )
      .where(page.condition)
      .orderBy(value, page.direction)
      .orderBy("id", page.direction)
      .limit(page.limit)
      .execute();
    const open = await countOpenProjects(
      unitOfWork,
      rows.map(({ id }) => id),
    );
    return page.toPage(
      rows,
      (row) => [row[value], row.id],
      (row) => toView(row, open),
    );
  }),
  handleQuery(clients.client, async ({ unitOfWork, actor }, { publicId }) => {
    const row = await unitOfWork
      .tables<DB>()
      .selectFrom("clients.client")
      .select(columns)
      .where(scopeFilter(actor, "clients.manage", { organization: "orgId" }))
      .where("publicId", "=", publicId)
      .executeTakeFirst();
    if (!row) throw new AppError("NOT_FOUND");
    return toView(row, await countOpenProjects(unitOfWork, [row.id]));
  }),
];

export const createClientsModule = (
  ports: ClientsPorts,
): { commands: RegisteredCommand[]; queries: RegisteredQuery[] } => ({
  commands: [createClient, updateClient, createArchiveClient(ports), restoreClient],
  queries: createQueries(ports),
});
