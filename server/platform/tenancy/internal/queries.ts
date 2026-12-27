import { tenancy, type Role } from "@vps/contracts";
import { capabilitiesOf, scopeFilter } from "../../authz/public";
import { getUser } from "../../identity/public";
import {
  AppError,
  handleQuery,
  pageBy,
  type MemberActor,
  type UnitOfWork,
} from "../../kernel/public";
import type { DB } from "../db/types";
import { listOwnOrganizations } from "./organizations";

const me = handleQuery(tenancy.me, async ({ unitOfWork, session }) => {
  const { id, displayName, email, hasTwoFactor } = await getUser(
    unitOfWork,
    session.userId,
  );
  const mine = await listOwnOrganizations(unitOfWork);
  const active = mine.find(
    (organization) => organization.id === session.activeOrganizationId,
  );
  const view = {
    user: { id, displayName, email, hasTwoFactor },
    organizations: mine.map(({ id, name, roles }) => ({
      id,
      name,
      roles: roles as Role[],
    })),
  };
  if (!active) return { ...view, active: null };
  await unitOfWork.enterOrganization(active.id);
  const person = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.person")
    .select("publicId")
    .where("orgId", "=", active.id)
    .where("id", "=", active.personId)
    .executeTakeFirstOrThrow();
  const roles = active.roles as Role[];
  const membership = {
    organizationId: active.id,
    personId: active.personId,
    roles,
    version: active.version,
  };
  return {
    ...view,
    active: {
      organizationId: active.id,
      personId: active.personId,
      personPublicId: person.publicId,
      membershipVersion: active.version,
      roles,
      capabilities: capabilitiesOf({ userId: session.userId, membership }),
    },
  };
});

const organization = handleQuery(tenancy.organization, async ({ unitOfWork }) => {
  const { weekStart, ...row } = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.organization")
    .select(["id", "name", "slug", "reportingTimezone", "reportingCurrency", "weekStart"])
    .where("id", "=", unitOfWork.organizationId)
    .executeTakeFirstOrThrow();
  return { ...row, weekStart: weekStart as "monday" };
});

const members = handleQuery(tenancy.members, async ({ unitOfWork, actor }, input) => {
  const page = pageBy({ value: "person.fullName", id: "person.id" }, input);
  const rows = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.person as person")
    .leftJoin("tenancy.orgMembership as membership", (join) =>
      join
        .onRef("membership.orgId", "=", "person.orgId")
        .onRef("membership.personId", "=", "person.id")
        .on("membership.status", "<>", "removed"),
    )
    .leftJoin("tenancy.invitation as invitation", (join) =>
      join
        .onRef("invitation.orgId", "=", "person.orgId")
        .onRef("invitation.personId", "=", "person.id")
        .on("invitation.acceptedAt", "is", null)
        .on("invitation.withdrawnAt", "is", null),
    )
    .select([
      "person.id",
      "person.publicId",
      "person.fullName",
      "person.workEmail",
      "membership.status",
      "membership.roles",
      "membership.version",
      "invitation.email as invitedEmail",
      "invitation.roles as invitedRoles",
      "invitation.expiresAt",
    ])
    .where(scopeFilter(actor, "tenancy.members.manage", { organization: "person.orgId" }))
    .where((where) =>
      where.or([
        where("membership.id", "is not", null),
        where("invitation.id", "is not", null),
      ]),
    )
    .where(page.condition)
    .orderBy("person.fullName", page.direction)
    .orderBy("person.id", page.direction)
    .limit(page.limit)
    .execute();
  return page.toPage(
    rows,
    (row) => [row.fullName, row.id],
    (row) => ({
      personId: row.id,
      publicId: row.publicId,
      fullName: row.fullName,
      email: row.workEmail ?? row.invitedEmail,
      status: (row.expiresAt ? "invited" : row.status) as "active",
      roles: (row.expiresAt ? row.invitedRoles : row.roles) as Role[],
      version: row.version,
      invitationExpiresAt: row.expiresAt?.toISOString() ?? null,
    }),
  );
});

/** The people the actor may see, with the columns of the directory. */
function visiblePeople(unitOfWork: UnitOfWork, actor: MemberActor) {
  return unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.person as person")
    .select([
      "person.id",
      "person.publicId",
      "person.fullName",
      "person.workEmail",
      "person.employmentType",
      "person.status",
      "person.startDate",
      "person.endDate",
    ])
    .where(
      scopeFilter(actor, "people.profile.edit", {
        organization: "person.orgId",
        person: "person.id",
      }),
    );
}
type PersonRow = Awaited<ReturnType<ReturnType<typeof visiblePeople>["execute"]>>[number];
const toView = (row: PersonRow) => ({
  ...row,
  employmentType: row.employmentType as "employee",
  status: row.status as "active",
});

const people = handleQuery(tenancy.people, async ({ unitOfWork, actor }, input) => {
  const { status } = input;
  const page = pageBy({ value: "person.fullName", id: "person.id" }, input);
  const rows = await visiblePeople(unitOfWork, actor)
    .$if(status !== undefined, (query) =>
      query.where("person.status", "=", status ?? "active"),
    )
    .where(page.condition)
    .orderBy("person.fullName", page.direction)
    .orderBy("person.id", page.direction)
    .limit(page.limit)
    .execute();
  return page.toPage(rows, (row) => [row.fullName, row.id], toView);
});

const person = handleQuery(
  tenancy.person,
  async ({ unitOfWork, actor }, { publicId }) => {
    const row = await visiblePeople(unitOfWork, actor)
      .where("person.publicId", "=", publicId)
      .executeTakeFirst();
    if (!row) throw new AppError("NOT_FOUND");
    return toView(row);
  },
);

export const tenancyQueries = [me, organization, members, people, person];
