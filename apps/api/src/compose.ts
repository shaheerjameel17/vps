import { auditStatement } from "@vps/server-platform/audit";
import { createBetterAuthProvider, oldIdentityRows } from "@vps/server-platform/identity";
import {
  createBindingMailer,
  createMailCatcherMailer,
  drainJobs,
  oldJobRows,
  onlyTo,
  type EmailBinding,
  type Mailer,
} from "@vps/server-platform/jobs";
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
  /** The host's mail service, which only the Worker entry can read (ADR-007 §6). */
  email?: EmailBinding | undefined;
};

function createMailer({ config, logger, email }: Environment): Mailer {
  // Staging without a mail route: nobody is allowed, so every mail is dropped and logged.
  if (!config.mail) return onlyTo([], { send: async () => undefined }, logger);
  const { from, catcherUrl, allowedRecipients } = config.mail;
  if (catcherUrl !== null) return createMailCatcherMailer({ httpUrl: catcherUrl, from });
  if (!email) throw new Error("The binding EMAIL is missing.");
  const mailer = createBindingMailer({ binding: email, from });
  return allowedRecipients ? onlyTo(allowedRecipients, mailer, logger) : mailer;
}

/** Puts the modules together. Nothing here knows where it runs. */
export function compose(environment: Environment): AppDependencies {
  const { config, logger, clock } = environment;
  const { open = openDatabase, limits = productLimits } = environment;
  const handlers = jobHandlers(config, createMailer(environment));
  const countAttempt = createAttemptCounter(config.authSecret, limits);
  const drain = async () => {
    const maintenance = open(config.maintenanceDatabaseUrl);
    const application = open(config.databaseUrl);
    try {
      return await drainJobs({
        maintenance,
        application,
        handlers,
        logger,
      });
    } finally {
      await Promise.all([maintenance.close(), application.close()]);
    }
  };
  return {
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
