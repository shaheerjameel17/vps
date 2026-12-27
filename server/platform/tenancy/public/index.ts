import type { JobHandler, Mailer } from "../../jobs/public";
import type { Config } from "../../kernel/public";
import { createInvitationMailHandler, invitationCommands } from "../internal/invitations";
import { memberCommands } from "../internal/member-commands";
import { organizationCommands } from "../internal/organizations";
import {
  createPersonCommands,
  endAccessHandler,
  type TenancyPorts,
} from "../internal/people";

export { isInvited } from "../internal/invitations";
export { loadMembership } from "../internal/members";
export type { AffectedWork, TenancyPorts } from "../internal/people";
export { tenancyQueries } from "../internal/queries";
export { organizationSettings } from "../internal/settings";
export type { TenancyViews } from "./views";

export const createTenancyCommands = (ports: TenancyPorts) => [
  ...organizationCommands,
  ...invitationCommands,
  ...memberCommands,
  ...createPersonCommands(ports),
];

export function createTenancyJobHandlers(options: {
  config: Config;
  mailer: Mailer;
}): JobHandler[] {
  return [createInvitationMailHandler(options), endAccessHandler];
}
