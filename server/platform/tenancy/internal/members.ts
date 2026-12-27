import type { Role } from "@vps/contracts";
import { sql } from "kysely";
import { mayChangeRoles } from "../../authz/public";
import {
  AppError,
  newUuid,
  type MemberActor,
  type Membership,
  type UnitOfWork,
} from "../../kernel/public";
import type { DB } from "../db/types";

/** The person's active membership of the active organization, read on every request. */
export async function loadMembership(unitOfWork: UnitOfWork): Promise<Membership | null> {
  const row = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.orgMembership as membership")
    .innerJoin("tenancy.organization as organization", (join) =>
      join
        .onRef("organization.id", "=", "membership.orgId")
        .on("organization.status", "=", "active"),
    )
    .select(["membership.personId", "membership.roles", "membership.version"])
    .where("membership.orgId", "=", unitOfWork.organizationId)
    .where("membership.userId", "=", unitOfWork.userId)
    .where("membership.status", "=", "active")
    .executeTakeFirst();
  return row
    ? { ...row, organizationId: unitOfWork.organizationId, roles: row.roles as Role[] }
    : null;
}

/** One change of members at a time per organization, so I-ID-2 can be counted safely. */
export async function lockOrganization(unitOfWork: UnitOfWork): Promise<void> {
  await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.organization")
    .select("id")
    .where("id", "=", unitOfWork.organizationId)
    .forNoKeyUpdate()
    .executeTakeFirstOrThrow();
}

/** Takes the lock, and refuses somebody whose own rights changed while waiting for it. */
export async function lockMembers(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
): Promise<void> {
  await lockOrganization(unitOfWork);
  const now = await loadMembership(unitOfWork);
  if (now?.version !== actor.membership.version) throw new AppError("FORBIDDEN");
}

/**
 * Takes the lock like `lockMembers`, and reads in the same statement what decides whether a
 * person's place may end: their roles, with those that an open invitation would give them,
 * and whether they are the last Owner (I-ID-2).
 */
export async function lockMembersFor(
  unitOfWork: UnitOfWork,
  actor: MemberActor,
  personId: string,
): Promise<{ roles: Role[]; isLastOwner: boolean }> {
  await lockOrganization(unitOfWork);
  const row = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.organization as organization")
    .innerJoin("tenancy.orgMembership as own", (join) =>
      join
        .onRef("own.orgId", "=", "organization.id")
        .on("own.userId", "=", actor.userId)
        .on("own.status", "=", "active"),
    )
    .leftJoin("tenancy.orgMembership as member", (join) =>
      join
        .onRef("member.orgId", "=", "organization.id")
        .on("member.personId", "=", personId),
    )
    .leftJoin("tenancy.invitation as invitation", (join) =>
      join
        .onRef("invitation.orgId", "=", "organization.id")
        .on("invitation.personId", "=", personId)
        .on("invitation.acceptedAt", "is", null)
        .on("invitation.withdrawnAt", "is", null),
    )
    .select([
      "own.version as ownVersion",
      "member.roles",
      "invitation.roles as invitedRoles",
      sql<boolean>`coalesce(
        member.status = 'active' and 'owner' = any(member.roles) and not exists (
          select from tenancy.org_membership as other
          where other.org_id = member.org_id and other.id <> member.id
            and other.status = 'active' and 'owner' = any(other.roles)
        ), false)`.as("isLastOwner"),
    ])
    .where("organization.id", "=", unitOfWork.organizationId)
    .where("organization.status", "=", "active")
    .executeTakeFirst();
  if (row?.ownVersion !== actor.membership.version) throw new AppError("FORBIDDEN");
  return {
    roles: [...(row.roles ?? []), ...(row.invitedRoles ?? [])] as Role[],
    isLastOwner: row.isLastOwner,
  };
}

export type MemberRow = {
  id: string;
  personId: string;
  roles: Role[];
  status: string;
  version: number;
};

export async function findMember(
  unitOfWork: UnitOfWork,
  personId: string,
): Promise<MemberRow | undefined> {
  const row = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.orgMembership")
    .select(["id", "personId", "roles", "status", "version"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("personId", "=", personId)
    .executeTakeFirst();
  return row && { ...row, roles: row.roles as Role[] };
}

/** A member who still has a place, active or suspended. Anybody else is not found. */
export async function requireMember(
  unitOfWork: UnitOfWork,
  personId: string,
): Promise<MemberRow> {
  const member = await findMember(unitOfWork, personId);
  if (!member || member.status === "removed") throw new AppError("NOT_FOUND");
  return member;
}

/** Only an active person can sign in as a member. */
export async function requireActivePerson(
  unitOfWork: UnitOfWork,
  personId: string,
): Promise<void> {
  const person = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.person")
    .select("status")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", personId)
    .executeTakeFirst();
  if (!person) throw new AppError("NOT_FOUND");
  if (person.status !== "active") throw new AppError("PERSON_INACTIVE");
}

export function requireRoleChange(
  actor: MemberActor,
  before: readonly Role[],
  after: readonly Role[],
): void {
  if (!mayChangeRoles(actor, before, after)) throw new AppError("FORBIDDEN");
}

/** I-ID-2. The caller holds the lock. */
export async function isLastOwner(
  unitOfWork: UnitOfWork,
  member: MemberRow,
): Promise<boolean> {
  if (member.status !== "active" || !member.roles.includes("owner")) return false;
  const other = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.orgMembership")
    .select("id")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "<>", member.id)
    .where("status", "=", "active")
    .where(sql<boolean>`'owner' = any(roles)`)
    .limit(1)
    .executeTakeFirst();
  return other === undefined;
}

/** Every change of roles or status raises the version (I-ID-4). */
export async function changeMember(
  unitOfWork: UnitOfWork,
  member: MemberRow,
  change: { roles?: Role[]; status?: "active" | "suspended" | "removed" },
): Promise<number> {
  const keepsOwner =
    (change.status ?? member.status) === "active" &&
    (change.roles ?? member.roles).includes("owner");
  if (!keepsOwner && (await isLastOwner(unitOfWork, member))) {
    throw new AppError("LAST_OWNER");
  }
  const { version } = await unitOfWork
    .tables<DB>()
    .updateTable("tenancy.orgMembership")
    .set({ ...change, version: sql`version + 1` })
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", member.id)
    .returning("version")
    .executeTakeFirstOrThrow();
  return version;
}

/**
 * Lets a person in, for the first time or again: the login, the membership and the place in
 * the workspace, in one statement. A planned last day stays, and its job still ends the
 * access; one that has passed is cleared. The caller holds the lock, or has just made the
 * organization.
 */
export async function admitMember(
  unitOfWork: UnitOfWork,
  {
    personId,
    userId,
    roles,
    now,
  }: { personId: string; userId: string; roles: Role[]; now: Date },
): Promise<void> {
  const orgId = unitOfWork.organizationId;
  await unitOfWork
    .tables<DB>()
    .with("person", (tables) =>
      tables
        .updateTable("tenancy.person")
        .from("tenancy.organization as organization")
        .set({
          userId,
          status: "active",
          endDate: sql<string | null>`case
            when (end_date + 1)::timestamp at time zone reporting_timezone > ${now}
            then end_date end`,
        })
        .whereRef("organization.id", "=", "tenancy.person.orgId")
        .where("tenancy.person.orgId", "=", orgId)
        .where("tenancy.person.id", "=", personId),
    )
    .with("membership", (tables) =>
      tables
        .insertInto("tenancy.orgMembership")
        .values({ id: newUuid(), orgId, personId, userId, roles })
        .onConflict((conflict) =>
          conflict.columns(["orgId", "personId"]).doUpdateSet({
            roles,
            status: "active",
            version: sql`org_membership.version + 1`,
          }),
        )
        .returning(["orgId", "id"]),
    )
    .insertInto("tenancy.workspaceMembership")
    .columns(["orgId", "workspaceId", "orgMembershipId"])
    .expression((tables) =>
      tables
        .selectFrom("membership")
        .innerJoin(
          "tenancy.workspace as workspace",
          "workspace.orgId",
          "membership.orgId",
        )
        .select(["membership.orgId", "workspace.id as workspaceId", "membership.id"]),
    )
    .onConflict((conflict) => conflict.doNothing())
    .execute();
}
