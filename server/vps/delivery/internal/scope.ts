import type { Capability } from "@vps/contracts";
import { can, scopeFilter } from "@vps/server-platform/authz";
import { AppError, type MemberActor, type UnitOfWork } from "@vps/server-platform/kernel";
import type { ProjectStatus } from "@vps/domain";
import { sql } from "kysely";
import type { Tables } from "./tables";

/** The projects that a person manages or is a member of (DOM-009 §3). */
export const memberProjects =
  ({ organizationId }: UnitOfWork) =>
  (personId: string) => sql`
    select project_id from delivery.project_member
    where org_id = ${organizationId} and person_id = ${personId} and removed_at is null
    union all
    select id from delivery.project
    where org_id = ${organizationId} and project_manager_id = ${personId}`;

/** The condition for a query on a table that is called "project". */
export const inScope = (
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  capability: Capability,
) =>
  scopeFilter(
    actor,
    capability,
    { organization: "project.orgId", project: "project.id" },
    memberProjects(unitOfWork),
  );

const columns = [
  "project.id",
  "project.code",
  "project.name",
  "project.type",
  "project.clientId",
  "project.status",
  "project.probability",
  "project.billingModel",
  "project.startDate",
  "project.endDate",
  "project.schedulingTimezone as timeZone",
  "project.projectManagerId",
  "project.currency",
  "project.defaultRevisionAllowance",
  "project.defaultBillable",
  "project.version",
] as const;

/** Locks a project that the actor may do this to, until the end of the transaction. */
export async function lockProject(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  capability: Capability,
  projectId: string,
) {
  const project = await unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.project as project")
    .select(columns)
    .where(inScope(unitOfWork, actor, capability))
    .where("project.id", "=", projectId)
    .forUpdate()
    .executeTakeFirst();
  if (!project) throw new AppError("NOT_FOUND");
  return project;
}

/**
 * The project of a change in another module, whose own permission the caller has checked. Its
 * status stays as it is until the end of the transaction; others may read and staff it too.
 */
export async function holdProjectStatus(unitOfWork: UnitOfWork, projectId: string) {
  const project = await unitOfWork
    .tables<Tables>()
    .selectFrom("delivery.project")
    .select([
      "id",
      "publicId",
      "code",
      "name",
      "status",
      "probability",
      "defaultBillable",
    ])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", projectId)
    .forShare()
    .executeTakeFirst();
  if (!project) throw new AppError("NOT_FOUND");
  return { ...project, status: project.status as ProjectStatus };
}

/** A colleague as this actor may see them: a name, and the ids for who may open the page. */
export function colleagueFor(actor: MemberActor, { organizationId }: UnitOfWork) {
  return ({
    id,
    publicId,
    fullName,
  }: {
    id: string;
    publicId: string;
    fullName: string;
  }) =>
    can(actor, "people.profile.edit", { organizationId, personId: id })
      ? { id, publicId, fullName }
      : { fullName };
}
