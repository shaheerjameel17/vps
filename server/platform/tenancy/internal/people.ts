import { tenancy, type AffectedWork } from "@vps/contracts";
import { sql } from "kysely";
import { z } from "zod";
import { can } from "../../authz/public";
import { enqueue, handleJob, type JobDefinition } from "../../jobs/public";
import {
  AppError,
  handleCommand,
  newPublicId,
  violates,
  type AuditChanges,
  type UnitOfWork,
} from "../../kernel/public";
import type { DB } from "../db/types";
import { invitedRoles, withdrawInvitation } from "./invitations";
import {
  changeMember,
  findMember,
  isLastOwner,
  lockMembers,
  lockOrganization,
  requireRoleChange,
  type MemberRow,
} from "./members";
import { idInUse } from "./organizations";

/** Names the field when the address already belongs to somebody else here. */
async function orAddressInUse<Result>(write: Promise<Result>): Promise<Result> {
  try {
    return await write;
  } catch (error) {
    if (violates(error, "person_org_id_work_email_key")) {
      throw new AppError("WORK_EMAIL_IN_USE");
    }
    if (violates(error, "person_pkey")) throw idInUse("personId");
    throw error;
  }
}

/** Names and addresses are personal, so the audit row says only that they changed. */
const markChanged = (input: Record<string, unknown>): AuditChanges =>
  Object.fromEntries(
    Object.entries(input)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([name]) => [name, true as const]),
  );

const createPerson = handleCommand(
  tenancy.createPerson,
  async ({ unitOfWork, actor }, { personId, ...fields }) => {
    const orgId = unitOfWork.organizationId;
    // A Member holds this capability for their own record only.
    if (!can(actor, "people.profile.edit", { organizationId: orgId })) {
      throw new AppError("FORBIDDEN");
    }
    await orAddressInUse(
      unitOfWork
        .tables<DB>()
        .insertInto("tenancy.person")
        .values({ id: personId, orgId, publicId: newPublicId(), ...fields })
        .execute(),
    );
    return {
      result: { personId },
      audit: { targetIds: [personId], changes: markChanged(fields) },
    };
  },
);

/** What a person may change about themselves (DOM-009 §4, "own (limited fields)"). */
const ownFields = new Set(["fullName"]);

const updatePerson = handleCommand(
  tenancy.updatePerson,
  async ({ unitOfWork, actor }, { personId, ...fields }) => {
    const organizationId = unitOfWork.organizationId;
    if (!can(actor, "people.profile.edit", { organizationId, personId })) {
      throw new AppError("NOT_FOUND");
    }
    const mayEditAll = can(actor, "people.profile.edit", { organizationId });
    if (!mayEditAll && Object.keys(fields).some((field) => !ownFields.has(field))) {
      throw new AppError("FORBIDDEN");
    }
    const updated = await orAddressInUse(
      unitOfWork
        .tables<DB>()
        .updateTable("tenancy.person")
        .set(fields)
        .where("orgId", "=", organizationId)
        .where("id", "=", personId)
        .returning("id")
        .executeTakeFirst(),
    );
    if (!updated) throw new AppError("NOT_FOUND");
    return {
      result: { personId },
      audit: { targetIds: [personId], changes: markChanged(fields) },
    };
  },
);

const endAccess = {
  name: "tenancy.endAccess",
  version: 1,
  payload: z.strictObject({ endDate: z.iso.date() }),
} satisfies JobDefinition;

/** What the product supplies, because this module may not import it (ENG-001 §2). */
export type TenancyPorts = {
  /** Reads only. Whoever plans the work decides what happens to it. */
  findWorkAfter: (
    unitOfWork: UnitOfWork,
    personId: string,
    lastDay: string,
  ) => Promise<AffectedWork[]>;
};

const createDeactivatePerson = ({ findWorkAfter }: TenancyPorts) =>
  handleCommand(
    tenancy.deactivatePerson,
    async ({ unitOfWork, actor, clock }, { personId, endDate }) => {
      await lockMembers(unitOfWork, actor);
      const member = await findMember(unitOfWork, personId);
      // The last day ends an open invitation as well, so its roles count too.
      const invited = await invitedRoles(unitOfWork, personId);
      requireRoleChange(actor, [...(member?.roles ?? []), ...invited], []);
      if (member && (await isLastOwner(unitOfWork, member))) {
        throw new AppError("LAST_OWNER");
      }
      // Access lasts until the end of that day, in the organization's own time zone.
      const person = await unitOfWork
        .tables<DB>()
        .updateTable("tenancy.person")
        .from("tenancy.organization")
        .set({
          endDate,
          status: sql`case when (${endDate}::date + 1)::timestamp
            at time zone reporting_timezone <= ${clock.now()}
            then 'inactive' else tenancy.person.status end`,
        })
        .whereRef("tenancy.organization.id", "=", "tenancy.person.orgId")
        .where("tenancy.person.orgId", "=", unitOfWork.organizationId)
        .where("tenancy.person.id", "=", personId)
        .where((where) =>
          where.or([where("startDate", "is", null), where("startDate", "<=", endDate)]),
        )
        .returning(
          sql<Date>`(${endDate}::date + 1)::timestamp at time zone reporting_timezone`.as(
            "ends",
          ),
        )
        .executeTakeFirst();
      if (!person) throw await missingOrTooEarly(unitOfWork, personId);
      if (person.ends <= clock.now()) {
        if (invited.length > 0) await withdrawInvitation(unitOfWork, personId);
        await endMembership(unitOfWork, member);
      } else {
        await enqueue(unitOfWork, endAccess, {
          aggregateId: personId,
          payload: { endDate },
          runAt: person.ends,
        });
      }
      return {
        result: {
          personId,
          affected: await findWorkAfter(unitOfWork, personId, endDate),
        },
        audit: { targetIds: [personId], changes: { endDate: true } },
      };
    },
  );

async function missingOrTooEarly(
  unitOfWork: UnitOfWork,
  personId: string,
): Promise<AppError> {
  const exists = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.person")
    .select("id")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", personId)
    .executeTakeFirst();
  if (!exists) return new AppError("NOT_FOUND");
  return new AppError("VALIDATION_FAILED", {
    issues: [{ path: "endDate", message: "This is before the start date." }],
  });
}

/**
 * The person stays in the records, as inactive; only their access ends (I-ID-6). The caller
 * withdraws an open invitation.
 */
async function endMembership(
  unitOfWork: UnitOfWork,
  member: MemberRow | undefined,
): Promise<void> {
  if (member && member.status !== "removed") {
    await changeMember(unitOfWork, member, { status: "removed" });
  }
}

export const endAccessHandler = handleJob(
  "tenancy.endAccess",
  endAccess,
  async (unitOfWork, job) => {
    await lockOrganization(unitOfWork);
    // A later change of the date has queued a job of its own.
    const person = await unitOfWork
      .tables<DB>()
      .selectFrom("tenancy.person")
      .select("id")
      .where("orgId", "=", unitOfWork.organizationId)
      .where("id", "=", job.aggregateId)
      .where("endDate", "=", job.payload.endDate)
      .executeTakeFirst();
    if (!person) return;
    const member = await findMember(unitOfWork, person.id);
    // Became the only Owner since: I-ID-2 comes first, and somebody has to decide.
    if (member && (await isLastOwner(unitOfWork, member))) return;
    await withdrawInvitation(unitOfWork, person.id);
    await unitOfWork
      .tables<DB>()
      .updateTable("tenancy.person")
      .set({ status: "inactive" })
      .where("orgId", "=", unitOfWork.organizationId)
      .where("id", "=", person.id)
      .execute();
    await endMembership(unitOfWork, member);
  },
);

export const createPersonCommands = (ports: TenancyPorts) => [
  createPerson,
  updatePerson,
  createDeactivatePerson(ports),
];
