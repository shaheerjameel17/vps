import { auditStatement } from "@vps/server-platform/audit";
import { createBetterAuthProvider, oldIdentityRows } from "@vps/server-platform/identity";
import { drainJobs, oldJobRows } from "@vps/server-platform/jobs";
import {
  cleanUp,
  createAttemptCounter,
  limits as productLimits,
  oldKernelRows,
  openDatabase,
  type Clock,
  type Config,
  type Database,
  type Limits,
  type Logger,
} from "@vps/server-platform/kernel";
import type { AppDependencies } from "./app";
import { isInvited, jobHandlers, moduleCommands, moduleQueries, ports } from "./modules";

const oldRows = [...oldKernelRows, ...oldJobRows, ...oldIdentityRows];

export type Environment = {
  config: Config;
  logger: Logger;
  clock: Clock;
  /** Tests share one connection between requests here (ADR-007 §3). */
  open?: (url: string) => Database;
  /** Only tests that send a crowd of commands as one person change these. */
  limits?: Limits;
};

/** Puts the modules together. Nothing here knows where it runs. */
export function compose({
  config,
  logger,
  clock,
  open = openDatabase,
  limits = productLimits,
}: Environment): AppDependencies & { cleanUp: () => Promise<void> } {
  const countAttempt = createAttemptCounter(config.authSecret, limits);
  const drain = async () => {
    const maintenance = open(config.maintenanceDatabaseUrl);
    const application = open(config.databaseUrl);
    try {
      return await drainJobs({
        maintenance,
        application,
        handlers: jobHandlers(config),
        logger,
      });
    } finally {
      await Promise.all([maintenance.close(), application.close()]);
    }
  };
  return {
    /** Once a day (PLT-169). */
    cleanUp: async () => {
      const maintenance = open(config.maintenanceDatabaseUrl);
      try {
        await cleanUp({ maintenance, oldRows, logger });
      } finally {
        await maintenance.close();
      }
    },
    config,
    logger,
    clock,
    commands: moduleCommands,
    queries: moduleQueries,
    ports: { ...ports, auditStatement },
    countAttempt,
    openDatabase: () => open(config.databaseUrl),
    createAuthProvider: (request) =>
      createBetterAuthProvider({
        ...request,
        config,
        logger,
        drainJobs: drain,
        countAttempt,
        isInvited: (email, token) => isInvited(request.database, email, token),
      }),
    drainJobs: drain,
  };
}
