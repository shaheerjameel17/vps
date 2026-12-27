import type { JobHandler } from "@vps/server-platform/jobs";
import type {
  PipelinePorts,
  RegisteredCommand,
  RegisteredQuery,
} from "@vps/server-platform/kernel";

/** Every handler of the product. A test compares these with the contracts. */
export const moduleCommands: readonly RegisteredCommand[] = [];
export const moduleQueries: readonly RegisteredQuery[] = [];
export const jobHandlers = (): readonly JobHandler[] => [];

export const ports: Omit<PipelinePorts, "recordAudit"> = {
  loadMembership: async () => null,
  holds: () => false,
};
