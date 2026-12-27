import { holds } from "@vps/server-platform/authz";
import { createAuthMailHandler } from "@vps/server-platform/identity";
import { createMailCatcherMailer, type JobHandler } from "@vps/server-platform/jobs";
import type {
  Config,
  PipelinePorts,
  RegisteredCommand,
  RegisteredQuery,
} from "@vps/server-platform/kernel";
import {
  createTenancyCommands,
  createTenancyJobHandlers,
  loadMembership,
  tenancyQueries,
} from "@vps/server-platform/tenancy";
import { peopleCommands, peopleQueries } from "@vps/server-vps/people";

export { isInvited } from "@vps/server-platform/tenancy";

/** Every handler of the product. A test compares these with the contracts. */
export const moduleCommands: readonly RegisteredCommand[] = [
  ...createTenancyCommands({ findWorkAfter: () => Promise.resolve([]) }),
  ...peopleCommands,
];
export const moduleQueries: readonly RegisteredQuery[] = [
  ...tenancyQueries,
  ...peopleQueries,
];

export function jobHandlers(config: Config): readonly JobHandler[] {
  const mailer = createMailCatcherMailer(config.mail);
  return [
    createAuthMailHandler({ config, mailer }),
    ...createTenancyJobHandlers({ config, mailer }),
  ];
}

export const ports: Omit<PipelinePorts, "recordAudit"> = { loadMembership, holds };
