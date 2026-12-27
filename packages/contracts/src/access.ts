import { z } from "zod";

/** The role set of DOM-009 §2. */
export const roles = [
  "owner",
  "admin",
  "finance",
  "resource_manager",
  "project_manager",
  "team_lead",
  "member",
] as const;
export type Role = (typeof roles)[number];

/** The roles that can be given in S0 (DOM-009 §2, rollout by stage). */
export const assignableRoles = ["owner", "admin", "member"] as const satisfies Role[];
export const assignableRoleSchema = z.enum(assignableRoles);

/** The capability list of DOM-009 §4. Who holds which is decided in platform/authz only. */
export const capabilities = [
  "tenancy.members.manage",
  "tenancy.roles.assign",
  "tenancy.entities.manage",
  "people.directory.view",
  "people.profile.edit",
  "people.timeoff.request",
  "people.timeoff.approve",
  "clients.manage",
  "delivery.project.create",
  "delivery.project.manage",
  "delivery.work.edit",
  "delivery.approval.record_client",
  "delivery.changeorder.manage",
  "staffing.demand.manage",
  "staffing.allocation.manage",
  "staffing.overallocate",
  "staffing.view",
  "time.entry.edit",
  "time.timesheet.approve",
  "economics.rate.bill.view",
  "economics.rate.cost.view",
  "economics.rate.manage",
  "economics.budget.view",
  "economics.project_financials.view",
  "audit.view",
] as const;
export type Capability = (typeof capabilities)[number];
export const capabilitySchema = z.enum(capabilities);
