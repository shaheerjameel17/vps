// The project workflow (DOM-005 §2).
import { delivery } from "@vps/contracts";
import {
  AppError,
  handleCommand,
  type AuditChanges,
  type Clock,
  type MemberActor,
  type RegisteredCommand,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { sql } from "kysely";
import { dateIn, type ProjectStatus } from "@vps/domain";
import { requireActiveClient } from "../../clients/public";
import { requireVersion } from "../../shared/public";
import type { DeliveryPorts } from "./ports";
import { lockProject } from "./scope";
import type { Tables } from "./tables";

const steps = {
  confirm: { from: ["tentative"], to: "confirmed" },
  start: { from: ["confirmed"], to: "active" },
  hold: { from: ["active"], to: "on_hold" },
  resume: { from: ["on_hold"], to: "active" },
  complete: { from: ["active", "on_hold"], to: "completed" },
  cancel: { from: ["tentative", "confirmed", "active", "on_hold"], to: "cancelled" },
  reopen: { from: ["completed"], to: "active" },
} as const satisfies Record<string, { from: ProjectStatus[]; to: ProjectStatus }>;

type StepInput = { projectId: string; version: number; reason?: string };

async function takeStep(
  { unitOfWork, actor }: { unitOfWork: UnitOfWork; actor: MemberActor },
  step: keyof typeof steps,
  { projectId, version, reason }: StepInput,
) {
  const project = await lockProject(
    unitOfWork,
    actor,
    "delivery.project.manage",
    projectId,
  );
  requireVersion(project, version);
  const { from, to } = steps[step];
  if (!from.some((status) => status === project.status)) {
    throw new AppError("WRONG_STATUS", { status: project.status });
  }
  if (step === "reopen" && project.clientId) {
    await requireActiveClient(unitOfWork, project.clientId);
  }
  await unitOfWork
    .tables<Tables>()
    .updateTable("delivery.project")
    .set({
      status: to,
      statusReason: reason ?? null,
      version: version + 1,
      ...(step === "confirm" ? { probability: 100 } : {}),
    })
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", projectId)
    .execute();
  const outcome = <Result extends object>(
    result: Result,
    changes: AuditChanges = {},
  ) => ({
    result: { projectId, ...result },
    versions: { [projectId]: version + 1 },
    audit: {
      targetIds: [projectId],
      changes: { status: { from: project.status, to }, ...changes },
    },
  });
  return { project, outcome };
}

async function cancelTasks(unitOfWork: UnitOfWork, projectId: string): Promise<number> {
  const { numUpdatedRows } = await unitOfWork
    .tables<Tables>()
    .updateTable("delivery.task")
    .set({ status: "cancelled", version: sql`version + 1` })
    .where("orgId", "=", unitOfWork.organizationId)
    .where("projectId", "=", projectId)
    .where("deletedAt", "is", null)
    .where("status", "not in", ["done", "cancelled"])
    .executeTakeFirst();
  return Number(numUpdatedRows);
}

const closeProject = async (
  context: { unitOfWork: UnitOfWork; actor: MemberActor; clock: Clock },
  step: "complete" | "cancel",
  input: StepInput,
  { endAllocations }: DeliveryPorts,
) => {
  const { project, outcome } = await takeStep(context, step, input);
  const today = dateIn(project.timeZone, context.clock.now());
  const ended = await endAllocations(context.unitOfWork, project.id, today);
  const cancelledTasks =
    step === "cancel" ? await cancelTasks(context.unitOfWork, project.id) : 0;
  return outcome(
    { ended, cancelledTasks },
    { ended: { to: ended.map(({ id }) => id) }, cancelledTasks: { to: cancelledTasks } },
  );
};

export const createStepCommands = (ports: DeliveryPorts): RegisteredCommand[] => [
  handleCommand(delivery.confirmProject, async (context, input) => {
    const { outcome } = await takeStep(context, "confirm", input);
    const conflicts = await ports.findConflicts(context.unitOfWork, input.projectId, {
      lock: true,
    });
    // Reported and recorded, not blocked (DOM-007 §7).
    const recorded = conflicts.map(({ personId, days }) => ({
      personId,
      dates: days.map(({ date }) => date),
    }));
    return outcome({ conflicts }, { conflicts: { to: recorded } });
  }),
  handleCommand(delivery.startProject, async (context, input) =>
    (await takeStep(context, "start", input)).outcome({}),
  ),
  handleCommand(delivery.holdProject, async (context, input) =>
    (await takeStep(context, "hold", input)).outcome({}),
  ),
  handleCommand(delivery.resumeProject, async (context, input) =>
    (await takeStep(context, "resume", input)).outcome({}),
  ),
  handleCommand(delivery.completeProject, (context, input) =>
    closeProject(context, "complete", input, ports),
  ),
  handleCommand(delivery.cancelProject, (context, input) =>
    closeProject(context, "cancel", input, ports),
  ),
  handleCommand(delivery.reopenProject, async (context, input) =>
    (await takeStep(context, "reopen", input)).outcome({}),
  ),
];
