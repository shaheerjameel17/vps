import { tenancy } from "@vps/contracts";
import { getUser, setActiveOrganization } from "../../identity/public";
import {
  AppError,
  handleCommand,
  newPublicId,
  newUuid,
  violates,
  type AuditChanges,
  type UnitOfWork,
} from "../../kernel/public";
import type { DB } from "../db/types";
import { admitMember } from "./members";

/**
 * A readable name of our own making; no URL depends on it (ADR-011). It always ends in random
 * letters, so that it never tells whether another company has the same name.
 */
function slugFor(name: string): string {
  const readable = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${readable || "company"}-${newPublicId().slice(0, 8).toLowerCase()}`;
}

const createOrganization = handleCommand(
  tenancy.createOrganization,
  async ({ unitOfWork, session, clock }, { organizationId, ...settings }) => {
    const user = await getUser(unitOfWork, session.userId);
    // The new organization is empty, so entering it opens nothing. If the id is taken, the
    // insert below fails and everything is rolled back.
    await unitOfWork.enterOrganization(organizationId);
    try {
      await unitOfWork
        .tables<DB>()
        .insertInto("tenancy.organization")
        .values({ id: organizationId, slug: slugFor(settings.name), ...settings })
        .execute();
    } catch (error) {
      if (violates(error, "organization_pkey")) throw idInUse("organizationId");
      throw error;
    }
    const tables = unitOfWork.tables<DB>();
    const orgId = organizationId;
    await tables
      .insertInto("tenancy.workspace")
      .values({
        id: newUuid(),
        orgId,
        name: settings.name,
        schedulingTimezoneDefault: settings.reportingTimezone,
      })
      .execute();
    // I-ID-8. Its registered details are filled in when legal entities get a screen (S2).
    await tables
      .insertInto("tenancy.legalEntity")
      .values({
        id: newUuid(),
        orgId,
        publicId: newPublicId(),
        displayName: settings.name,
        legalName: settings.name,
        defaultCurrency: settings.reportingCurrency,
        isDefault: true,
      })
      .execute();
    const personId = newUuid();
    await tables
      .insertInto("tenancy.person")
      .values({
        id: personId,
        orgId,
        publicId: newPublicId(),
        fullName: user.displayName,
        workEmail: user.email,
        employmentType: "employee",
      })
      .execute();
    await admitMember(unitOfWork, {
      personId,
      userId: user.id,
      roles: ["owner"],
      now: clock.now(),
    });
    await setActiveOrganization(unitOfWork, session.id, orgId);
    return {
      result: { organizationId },
      audit: {
        targetIds: [organizationId, personId],
        changes: Object.fromEntries(
          Object.entries(settings).map(([name, to]) => [name, { to }]),
        ),
      },
    };
  },
);

export function idInUse(path: string): AppError {
  return new AppError("VALIDATION_FAILED", {
    issues: [{ path, message: "This id is in use. Make a new one." }],
  });
}

const switchOrganization = handleCommand(
  tenancy.switchOrganization,
  async ({ unitOfWork, session }, { organizationId }) => {
    const [mine] = await listOwnOrganizations(unitOfWork, organizationId);
    if (!mine) throw new AppError("NOT_FOUND");
    await unitOfWork.enterOrganization(organizationId);
    await setActiveOrganization(unitOfWork, session.id, organizationId);
    return {
      result: { organizationId },
      audit: { targetIds: [organizationId], changes: {} },
    };
  },
);

/** The organizations a person may enter, read before any of them is active. */
export function listOwnOrganizations(unitOfWork: UnitOfWork, organizationId?: string) {
  return unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.orgMembership as membership")
    .innerJoin(
      "tenancy.organization as organization",
      "organization.id",
      "membership.orgId",
    )
    .select([
      "organization.id",
      "organization.name",
      "membership.roles",
      "membership.personId",
      "membership.version",
    ])
    .where("membership.userId", "=", unitOfWork.userId)
    .where("membership.status", "=", "active")
    .where("organization.status", "=", "active")
    .$if(organizationId !== undefined, (query) =>
      query.where("organization.id", "=", organizationId ?? ""),
    )
    .orderBy("organization.name")
    .orderBy("organization.id")
    .execute();
}

const updateOrganization = handleCommand(
  tenancy.updateOrganization,
  async ({ unitOfWork }, input) => {
    const tables = unitOfWork.tables<DB>();
    const id = unitOfWork.organizationId;
    const fields = [
      "name",
      "reportingTimezone",
      "reportingCurrency",
      "weekStart",
    ] as const;
    const before = await tables
      .selectFrom("tenancy.organization")
      .select(fields)
      .where("id", "=", id)
      .forNoKeyUpdate()
      .executeTakeFirstOrThrow();
    await tables
      .updateTable("tenancy.organization")
      .set(input)
      .where("id", "=", id)
      .execute();
    const changes: AuditChanges = {};
    for (const field of fields) {
      const to = input[field];
      if (to !== undefined && to !== before[field]) {
        changes[field] = { from: before[field], to };
      }
    }
    return { result: { organizationId: id }, audit: { targetIds: [id], changes } };
  },
);

export const organizationCommands = [
  createOrganization,
  switchOrganization,
  updateOrganization,
];
