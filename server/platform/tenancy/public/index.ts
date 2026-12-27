import type { JobHandler, Mailer } from "../../jobs/public";
import type { Config } from "../../kernel/public";
import { createInvitationMailHandler, invitationCommands } from "../internal/invitations";
import { memberCommands } from "../internal/member-commands";
import { organizationCommands } from "../internal/organizations";
import { endAccessHandler, personCommands } from "../internal/people";

export { isInvited } from "../internal/invitations";
export { loadMembership } from "../internal/members";
export { tenancyQueries } from "../internal/queries";

export const tenancyCommands = [
  ...organizationCommands,
  ...invitationCommands,
  ...memberCommands,
  ...personCommands,
];

export function createTenancyJobHandlers(options: {
  config: Config;
  mailer: Mailer;
}): JobHandler[] {
  return [createInvitationMailHandler(options), endAccessHandler];
}
