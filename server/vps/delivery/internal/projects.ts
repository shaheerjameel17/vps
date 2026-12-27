import { delivery, type AffectedWork } from "@vps/contracts";
import { organizationSettings } from "@vps/server-platform/tenancy";
import {
  AppError,
  handleCommand,
  newPublicId,
  violates,
  type RegisteredCommand,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { requireActiveClient } from "../../clients/public";
import { requireActivePerson } from "../../people/public";
import {
  createWithId,
  markChanged,
  requireEverywhere,
  requireVersion,
} from "../../shared/public";
import type { DeliveryPorts } from "./ports";
import { lockProject } from "./scope";
import type { Tables } from "./tables";
import { openTasksOf } from "./task-view";

const invalid = (path: string, message: string) =>
  new AppError("VALIDATION_FAILED", { issues: [{ path, message }] });

/** I-PRJ-2. The database refuses the same; this says what is wrong. */
function requireFittingType(project: {
  type: string;
  clientId: string | null;
  billingModel: string | undefined;
}): void {
  const { type, clientId, billingModel } = project;
  if (type === "internal") {
    if (clientId !== null) {
      throw invalid("clientId", "An internal project has no client.");
    }
    if (billingModel !== "non_billable") {
      throw invalid("billingModel", "An internal project is not billable.");
    }
  } else if (clientId === null) {
    throw invalid("clientId", "Choose the client.");
  } else if (billingModel === undefined) {
    throw invalid("billingModel", "Choose how the project is billed.");
  }
}

const createProject = handleCommand(
  delivery.createProject,
  async ({ unitOfWork, actor }, { projectId, timeZone, ...fields }) => {
    requireEverywhere(actor, "delivery.project.create", unitOfWork);
    const { type, clientId, status, probability } = fields;
    const billingModel =
      fields.billingModel ?? (type === "internal" ? "non_billable" : undefined);
    requireFittingType({ type, clientId, billingModel });
    if (status === "tentative" && probability === undefined) {
      throw new AppError("PROBABILITY_REQUIRED");
    }
    const client = clientId ? await requireActiveClient(unitOfWork, clientId) : null;
    const projectManagerId = fields.projectManagerId ?? actor.membership.personId;
    await requireActivePerson(unitOfWork, projectManagerId);
    const settings = await organizationSettings(unitOfWork);
    const publicId = newPublicId();
    try {
      await createWithId(
        unitOfWork
          .tables<Tables>()
          .insertInto("delivery.project")
          .values({
            ...fields,
            id: projectId,
            orgId: unitOfWork.organizationId,
            workspaceId: settings.workspaceId,
            publicId,
            probability: status === "tentative" ? (probability ?? 0) : 100,
            billingModel: billingModel ?? "non_billable",
            schedulingTimezone:
              timeZone ?? client?.timeZone ?? settings.schedulingTimezoneDefault,
            currency:
              fields.currency ?? client?.currency ?? settings.defaultEntityCurrency,
            projectManagerId,
            contractingEntityId: settings.defaultEntityId,
            defaultBillable: fields.defaultBillable ?? billingModel !== "non_billable",
          })
          .execute(),
        { table: "project", field: "projectId" },
      );
    } catch (error) {
      if (violates(error, "project_org_id_code_key")) throw new AppError("CODE_IN_USE");
      throw error;
    }
    return {
      result: { projectId, publicId },
      versions: { [projectId]: 1 },
      audit: {
        targetIds: [projectId],
        changes: { ...markChanged({ timeZone, ...fields }), status: { to: status } },
      },
    };
  },
);

const createUpdateProject = ({ listAllocations }: DeliveryPorts) =>
  handleCommand(
    delivery.updateProject,
    async ({ unitOfWork, actor }, { projectId, version, timeZone, ...fields }) => {
      const current = await lockProject(
        unitOfWork,
        actor,
        "delivery.project.manage",
        projectId,
      );
      const { clientId, projectManagerId, probability } = fields;
      const next = { ...current, ...definedOf(fields) };
      requireFittingType(next);
      if (clientId) await requireActiveClient(unitOfWork, clientId);
      if (projectManagerId) await requireActivePerson(unitOfWork, projectManagerId);
      requireVersion(current, version);
      if (probability !== undefined && current.status !== "tentative") {
        throw new AppError("WRONG_STATUS", { status: current.status });
      }
      if (next.endDate < next.startDate) {
        throw invalid("endDate", "The end cannot be before the start.");
      }
      await unitOfWork
        .tables<Tables>()
        .updateTable("delivery.project")
        .set({ ...fields, schedulingTimezone: timeZone, version: version + 1 })
        .where("orgId", "=", unitOfWork.organizationId)
        .where("id", "=", projectId)
        .execute();
      // I-PRJ-3: what no longer fits is listed, and stays as it is.
      const hasNewDates = Boolean(fields.startDate ?? fields.endDate);
      const work = hasNewDates
        ? [
            ...(await listAllocations(unitOfWork, projectId)),
            ...(await listOpenTasks(unitOfWork, projectId)),
          ]
        : [];
      return {
        result: {
          projectId,
          outside: work.filter(
            ({ startDate, endDate }) =>
              (startDate !== null && startDate < next.startDate) ||
              (endDate !== null && endDate > next.endDate),
          ),
        },
        versions: { [projectId]: version + 1 },
        audit: {
          targetIds: [projectId],
          changes: markChanged({ timeZone, ...fields }),
        },
      };
    },
  );

async function listOpenTasks(
  unitOfWork: UnitOfWork,
  projectId: string,
): Promise<AffectedWork[]> {
  const rows = await openTasksOf(unitOfWork, projectId)
    .select(["task.id", "task.title", "task.startDate", "task.dueDate"])
    .orderBy("task.number")
    .execute();
  return rows.map(({ id, title, startDate, dueDate }) => ({
    kind: "task",
    id,
    label: title,
    startDate: startDate ?? dueDate,
    endDate: dueDate ?? startDate,
  }));
}

const definedOf = <Fields extends Record<string, unknown>>(fields: Fields) =>
  Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  ) as { [Name in keyof Fields]?: Exclude<Fields[Name], undefined> };

export const createProjectCommands = (ports: DeliveryPorts): RegisteredCommand[] => [
  createProject,
  createUpdateProject(ports),
];
