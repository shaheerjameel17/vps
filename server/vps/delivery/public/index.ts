import type { RegisteredCommand, RegisteredQuery } from "@vps/server-platform/kernel";
import { memberCommands } from "../internal/members";
import type { DeliveryPorts } from "../internal/ports";
import { createProjectCommands } from "../internal/projects";
import { createProjectQueries } from "../internal/queries";
import { createStepCommands } from "../internal/steps";
import { taskQueries } from "../internal/task-view";
import { taskCommands } from "../internal/tasks";

export { addMember } from "../internal/members";
export type { DeliveryPorts, ProjectConflicts } from "../internal/ports";
export { countOpenProjects } from "../internal/queries";
export { holdProjectStatus } from "../internal/scope";
export type { DeliveryViews } from "./views";

export const createDeliveryModule = (
  ports: DeliveryPorts,
): { commands: RegisteredCommand[]; queries: RegisteredQuery[] } => ({
  commands: [
    ...createProjectCommands(ports),
    ...createStepCommands(ports),
    ...memberCommands,
    ...taskCommands,
  ],
  queries: [...createProjectQueries(ports), ...taskQueries],
});
