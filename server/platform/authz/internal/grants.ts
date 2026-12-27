import type { Capability, Role } from "@vps/contracts";

/** Which records a grant covers (DOM-009 §3). */
export type GrantScope = "org" | "teams" | "projects" | "own";
type Grants = Partial<Record<Role, GrantScope>>;

const everyRole = (scope: GrantScope): Grants => ({
  owner: scope,
  admin: scope,
  finance: scope,
  resource_manager: scope,
  project_manager: scope,
  team_lead: scope,
  member: scope,
});

/**
 * DOM-009 §4, one line per capability. What is not here is denied. A Resource Manager's
 * "org/teams" stands here as the narrower one until that role can be assigned (S2).
 */
export const grants: Record<Capability, Grants> = {
  "tenancy.members.manage": { owner: "org", admin: "org" },
  // An Admin never gives or takes the Owner role: `mayChangeRoles`.
  "tenancy.roles.assign": { owner: "org", admin: "org" },
  "tenancy.entities.manage": { owner: "org", admin: "org" },
  // The name and work email of active colleagues, nothing else (GOV-006 D-081).
  "people.directory.view": everyRole("org"),
  "people.profile.edit": {
    owner: "org",
    admin: "org",
    resource_manager: "teams",
    team_lead: "teams",
    member: "own",
  },
  "people.timeoff.request": everyRole("own"),
  "people.timeoff.approve": {
    owner: "org",
    resource_manager: "teams",
    team_lead: "teams",
  },
  "clients.manage": {
    owner: "org",
    admin: "org",
    finance: "org",
    project_manager: "projects",
  },
  "delivery.project.create": { owner: "org", admin: "org", project_manager: "org" },
  "delivery.project.manage": { owner: "org", admin: "org", project_manager: "projects" },
  "delivery.work.edit": {
    owner: "org",
    admin: "org",
    project_manager: "projects",
    team_lead: "teams",
    member: "projects",
  },
  "delivery.approval.record_client": { owner: "org", project_manager: "projects" },
  "delivery.changeorder.manage": {
    owner: "org",
    finance: "org",
    project_manager: "projects",
  },
  "staffing.demand.manage": {
    owner: "org",
    resource_manager: "teams",
    project_manager: "projects",
  },
  "staffing.allocation.manage": { owner: "org", resource_manager: "teams" },
  "staffing.overallocate": { owner: "org", resource_manager: "teams" },
  "staffing.view": {
    owner: "org",
    admin: "org",
    finance: "org",
    resource_manager: "org",
    project_manager: "org",
    team_lead: "teams",
    member: "own",
  },
  "time.entry.edit": { owner: "own", admin: "own", finance: "org", member: "own" },
  "time.timesheet.approve": {
    owner: "org",
    finance: "org",
    project_manager: "projects",
    team_lead: "teams",
  },
  "economics.rate.bill.view": {
    owner: "org",
    finance: "org",
    project_manager: "projects",
  },
  "economics.rate.cost.view": { owner: "org", finance: "org" },
  "economics.rate.manage": { owner: "org", finance: "org" },
  "economics.budget.view": {
    owner: "org",
    finance: "org",
    project_manager: "projects",
    team_lead: "teams",
  },
  // A Project Manager only if the organization allows it, a setting that arrives in S3.
  "economics.project_financials.view": { owner: "org", finance: "org" },
  "audit.view": { owner: "org", admin: "org" },
};
