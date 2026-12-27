import type { Capability, Role } from "@vps/contracts";
import { sql, type Expression, type RawBuilder, type SqlBool } from "kysely";
import type { Actor, MemberActor } from "../../kernel/public";
import { grants, type GrantScope } from "./grants";

/** What DOM-009 needs to know of a record. A fact left out never helps to get access. */
export type Resource = {
  organizationId: string;
  /** The person the record is about. */
  personId?: string;
  /** The people on the record's project; the delivery module supplies the list. */
  projectMemberIds?: readonly string[];
};

/** Several roles add up (DOM-009 §2). */
function scopesOf(actor: Actor, capability: Capability): Set<GrantScope> {
  const scopes = (actor.membership?.roles ?? []).map((role) => grants[capability][role]);
  return new Set(scopes.filter((scope) => scope !== undefined));
}

/** Whether the actor holds the capability on any record at all. */
export function holds(actor: Actor, capability: Capability): boolean {
  return scopesOf(actor, capability).size > 0;
}

/** Whether the actor may do this to this record (DOM-009 §5). */
export function can(actor: Actor, capability: Capability, resource: Resource): boolean {
  const { membership } = actor;
  if (!membership || membership.organizationId !== resource.organizationId) return false;
  const scopes = scopesOf(actor, capability);
  // Teams arrive in S2; until then a grant at that scope covers nothing.
  return (
    scopes.has("org") ||
    (scopes.has("own") && resource.personId === membership.personId) ||
    (scopes.has("projects") &&
      resource.projectMemberIds?.includes(membership.personId) === true)
  );
}

/** Where a query finds the same facts. A column left out never helps to get access. */
export type ScopeColumns = {
  organization: string;
  person?: string;
  /** With `memberProjects`: a subquery with the ids of the projects of a person. */
  project?: string;
};

/** The same rule as `can`, as a condition for a query. Always includes the organization. */
export function scopeFilter(
  actor: MemberActor,
  capability: Capability,
  columns: ScopeColumns,
  memberProjects?: (personId: string) => Expression<unknown>,
): RawBuilder<SqlBool> {
  const { organizationId, personId } = actor.membership;
  const scopes = scopesOf(actor, capability);
  const alternatives: RawBuilder<SqlBool>[] = [];
  if (scopes.has("org")) alternatives.push(sql`true`);
  if (scopes.has("own") && columns.person) {
    alternatives.push(sql`${sql.ref(columns.person)} = ${personId}`);
  }
  if (scopes.has("projects") && columns.project && memberProjects) {
    alternatives.push(sql`${sql.ref(columns.project)} in (${memberProjects(personId)})`);
  }
  const isInScope =
    alternatives.length > 0 ? sql.join(alternatives, sql` or `) : sql`false`;
  return sql`(${sql.ref(columns.organization)} = ${organizationId} and (${isInScope}))`;
}

/** Everything the actor holds somewhere, for the client to show or hide controls. */
export function capabilitiesOf(actor: Actor): Capability[] {
  return (Object.keys(grants) as Capability[]).filter((name) => holds(actor, name));
}

/** "org (not Owner)": only an Owner gives the Owner role, takes it, or acts on an Owner. */
export function mayChangeRoles(
  actor: Actor,
  before: readonly Role[],
  after: readonly Role[],
): boolean {
  const isOwner = actor.membership?.roles.includes("owner") ?? false;
  const concernsOwner = before.includes("owner") || after.includes("owner");
  return holds(actor, "tenancy.roles.assign") && (isOwner || !concernsOwner);
}
