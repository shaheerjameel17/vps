import { recordAudit } from "@vps/server-platform/audit";
import { drainJobs } from "@vps/server-platform/jobs";
import {
  openDatabase,
  type Clock,
  type Config,
  type Database,
  type Logger,
} from "@vps/server-platform/kernel";
import type { AppDependencies } from "./app";
import { jobHandlers, moduleCommands, moduleQueries, ports } from "./modules";

export type Environment = {
  config: Config;
  logger: Logger;
  clock: Clock;
  /** Tests share one connection between requests here (ADR-007 §3). */
  open?: (url: string) => Database;
};

/** Puts the modules together. Nothing here knows where it runs. */
export function compose({
  config,
  logger,
  clock,
  open = openDatabase,
}: Environment): AppDependencies {
  return {
    config,
    logger,
    clock,
    commands: moduleCommands,
    queries: moduleQueries,
    ports: { ...ports, recordAudit },
    openDatabase: () => open(config.databaseUrl),
    createAuthProvider: () => ({
      getSession: async () => null,
      handle: async () => new Response(null, { status: 404 }),
    }),
    drainJobs: async () => {
      const maintenance = open(config.maintenanceDatabaseUrl);
      const application = open(config.databaseUrl);
      try {
        return await drainJobs({
          maintenance,
          application,
          handlers: jobHandlers(),
          logger,
        });
      } finally {
        await Promise.all([maintenance.close(), application.close()]);
      }
    },
  };
}
