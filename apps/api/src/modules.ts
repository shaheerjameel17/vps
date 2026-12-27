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
import { createClientsModule } from "@vps/server-vps/clients";
import { countOpenProjects, createDeliveryModule } from "@vps/server-vps/delivery";
import { peopleCommands, peopleQueries } from "@vps/server-vps/people";
import {
  deliveryPorts,
  findWorkAfter,
  staffingCommands,
  staffingQueries,
} from "@vps/server-vps/staffing";

export { isInvited } from "@vps/server-platform/tenancy";

// Clients and delivery need facts of modules that build on them. They get them here, so that
// imports go one way only (ENG-001 §2).
const clients = createClientsModule({ countOpenProjects });
const delivery = createDeliveryModule(deliveryPorts);

/** Every handler of the product. A test compares these with the contracts. */
export const moduleCommands: readonly RegisteredCommand[] = [
  ...createTenancyCommands({ findWorkAfter }),
  ...peopleCommands,
  ...clients.commands,
  ...delivery.commands,
  ...staffingCommands,
];
export const moduleQueries: readonly RegisteredQuery[] = [
  ...tenancyQueries,
  ...peopleQueries,
  ...clients.queries,
  ...delivery.queries,
  ...staffingQueries,
];

export function jobHandlers(config: Config): readonly JobHandler[] {
  const mailer = createMailCatcherMailer(config.mail);
  return [
    createAuthMailHandler({ config, mailer }),
    ...createTenancyJobHandlers({ config, mailer }),
  ];
}

export const ports: Omit<PipelinePorts, "auditStatement"> = { loadMembership, holds };
