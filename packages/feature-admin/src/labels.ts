import type { Role, tenancy } from "@vps/contracts";
import type { QueryResult } from "@vps/api-client";
import type { StatusLabelTone } from "@vps/ui";

export type Member = QueryResult<typeof tenancy.members>["items"][number];

export const roleLabels: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  finance: "Finance",
  resource_manager: "Resource manager",
  project_manager: "Project manager",
  team_lead: "Team lead",
  member: "Member",
};

export const rolesText = (roles: readonly Role[]) =>
  roles.map((role) => roleLabels[role]).join(", ");

export const memberStatuses: Record<
  Member["status"],
  { label: string; tone: StatusLabelTone }
> = {
  active: { label: "Active", tone: "success" },
  invited: { label: "Invited", tone: "neutral" },
  suspended: { label: "Suspended", tone: "warning" },
};
