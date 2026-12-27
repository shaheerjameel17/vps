import { createAuthMailHandler } from "@vps/server-platform/identity";
import { createMailCatcherMailer, type JobHandler } from "@vps/server-platform/jobs";
import type {
  Config,
  Database,
  PipelinePorts,
  RegisteredCommand,
  RegisteredQuery,
} from "@vps/server-platform/kernel";

/** Every handler of the product. A test compares these with the contracts. */
export const moduleCommands: readonly RegisteredCommand[] = [];
export const moduleQueries: readonly RegisteredQuery[] = [];

export function jobHandlers(config: Config): readonly JobHandler[] {
  const mailer = createMailCatcherMailer(config.mail);
  return [createAuthMailHandler({ config, mailer })];
}

export const ports: Omit<PipelinePorts, "recordAudit"> = {
  loadMembership: async () => null,
  holds: () => false,
};

export const isInvited = async (
  _database: Database,
  _email: string,
  _token: string,
): Promise<boolean> => false;
