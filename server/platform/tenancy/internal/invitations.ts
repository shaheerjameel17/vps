import { tenancy, type Role } from "@vps/contracts";
import { sql } from "kysely";
import { z } from "zod";
import { getUser, setActiveOrganization } from "../../identity/public";
import { enqueue, handleJob, type JobDefinition, type Mailer } from "../../jobs/public";
import {
  AppError,
  handleCommand,
  newPublicId,
  newSecretToken,
  newUuid,
  sha256,
  type Config,
  type Database,
  type UnitOfWork,
} from "../../kernel/public";
import type { DB } from "../db/types";
import {
  admitMember,
  findMember,
  lockMembers,
  lockOrganization,
  requireRoleChange,
} from "./members";

const invitationDays = 7;

/** The payload names the invitation only. The token is made when the email is sent. */
const sendInvitation = {
  name: "tenancy.sendInvitation",
  version: 1,
  payload: z.strictObject({}),
} satisfies JobDefinition;

/** The roles that the open invitation of a person would give; none without one. */
export async function invitedRoles(
  unitOfWork: UnitOfWork,
  personId: string,
): Promise<Role[]> {
  const row = await unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.invitation")
    .select("roles")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("personId", "=", personId)
    .where("acceptedAt", "is", null)
    .where("withdrawnAt", "is", null)
    .executeTakeFirst();
  return (row?.roles ?? []) as Role[];
}

/** Closes the open invitation of a person, if there is one. */
export async function withdrawInvitation(
  unitOfWork: UnitOfWork,
  personId: string,
): Promise<{ roles: Role[] } | undefined> {
  const row = await unitOfWork
    .tables<DB>()
    .updateTable("tenancy.invitation")
    .set({ withdrawnAt: sql`now()` })
    .where("orgId", "=", unitOfWork.organizationId)
    .where("personId", "=", personId)
    .where("acceptedAt", "is", null)
    .where("withdrawnAt", "is", null)
    .returning("roles")
    .executeTakeFirst();
  return row && { roles: row.roles as Role[] };
}

const inviteMember = handleCommand(
  tenancy.inviteMember,
  async ({ unitOfWork, actor, clock }, { email, fullName, employmentType, roles }) => {
    await lockMembers(unitOfWork, actor);
    const tables = unitOfWork.tables<DB>();
    const orgId = unitOfWork.organizationId;
    const known = await tables
      .selectFrom("tenancy.person")
      .select("id")
      .where("orgId", "=", orgId)
      .where("workEmail", "=", email)
      .executeTakeFirst();
    const personId = known?.id ?? newUuid();
    const member = known && (await findMember(unitOfWork, personId));
    if (member?.status === "active") throw new AppError("ALREADY_MEMBER");
    if (!known) {
      await tables
        .insertInto("tenancy.person")
        .values({
          id: personId,
          orgId,
          publicId: newPublicId(),
          fullName,
          workEmail: email,
          employmentType,
        })
        .execute();
    }
    // Only the newest link works. An Admin replaces no invitation or member that is an Owner.
    const replaced = await withdrawInvitation(unitOfWork, personId);
    requireRoleChange(
      actor,
      [...(member?.roles ?? []), ...(replaced?.roles ?? [])],
      roles,
    );
    const invitationId = newUuid();
    const expiresAt = clock.now();
    expiresAt.setUTCDate(expiresAt.getUTCDate() + invitationDays);
    await tables
      .insertInto("tenancy.invitation")
      .values({ id: invitationId, orgId, personId, email, roles, expiresAt })
      .execute();
    await enqueue(unitOfWork, sendInvitation, { aggregateId: invitationId, payload: {} });
    return {
      result: { personId },
      audit: {
        targetIds: [personId, invitationId],
        changes: { email: true, roles: { to: roles } },
      },
    };
  },
);

export function createInvitationMailHandler(options: { config: Config; mailer: Mailer }) {
  return handleJob("tenancy.sendInvitation", sendInvitation, async (unitOfWork, job) => {
    const token = newSecretToken();
    const invitation = await unitOfWork
      .tables<DB>()
      .updateTable("tenancy.invitation")
      .from("tenancy.organization")
      .set({ tokenHash: sha256(token) })
      .whereRef("tenancy.organization.id", "=", "tenancy.invitation.orgId")
      .where("tenancy.invitation.orgId", "=", unitOfWork.organizationId)
      .where("tenancy.invitation.id", "=", job.aggregateId)
      .where("acceptedAt", "is", null)
      .where("withdrawnAt", "is", null)
      .returning(["email", "tenancy.organization.name as organization"])
      .executeTakeFirst();
    if (!invitation) return; // Withdrawn or replaced in the meantime.
    await options.mailer.send({
      to: invitation.email,
      subject: `Join ${invitation.organization} on Vulto`,
      text: `You are invited to join ${invitation.organization} on Vulto. Open this link within ${invitationDays} days, and sign in or sign up with this email address:\n\n${options.config.baseUrl}/invitation#token=${token}\n\nIf you did not expect this, ignore this message.`,
    });
  });
}

/** The one invitation whose link the caller holds, read before any organization is known. */
async function findByToken(unitOfWork: UnitOfWork, token: string) {
  const tokenHash = sha256(token);
  await unitOfWork.setLocal("app.invitation_token_hash", tokenHash);
  return unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.invitation")
    .select(["id", "orgId", "email", "expiresAt"])
    .where("tokenHash", "=", tokenHash)
    .where("acceptedAt", "is", null)
    .where("withdrawnAt", "is", null)
    .executeTakeFirst();
}

/** Lets an invited person sign up where sign-up is closed (PLT-161). */
export function isInvited(
  database: Database,
  email: string,
  token: string,
): Promise<boolean> {
  return database.transaction(
    { organizationId: null, userId: null, requestId: "sign-up", readOnly: true },
    async (unitOfWork) => {
      const invitation = await findByToken(unitOfWork, token);
      return invitation?.email === email && invitation.expiresAt > new Date();
    },
  );
}

const acceptInvitation = handleCommand(
  tenancy.acceptInvitation,
  async ({ unitOfWork, session, clock }, { token }) => {
    const found = await findByToken(unitOfWork, token);
    if (!found) throw new AppError("INVITATION_INVALID");
    await unitOfWork.enterOrganization(found.orgId);
    await lockOrganization(unitOfWork);
    const orgId = unitOfWork.organizationId;
    // Checked again under the lock: it may have been used or withdrawn a moment ago. A
    // refusal further down rolls this back.
    const invitation = await unitOfWork
      .tables<DB>()
      .updateTable("tenancy.invitation as invitation")
      .from("tenancy.person as person")
      .from("tenancy.organization as organization")
      .set({ acceptedAt: clock.now() })
      .whereRef("person.orgId", "=", "invitation.orgId")
      .whereRef("person.id", "=", "invitation.personId")
      .whereRef("organization.id", "=", "invitation.orgId")
      .where("organization.status", "=", "active")
      .where("invitation.orgId", "=", orgId)
      .where("invitation.id", "=", found.id)
      .where("invitation.expiresAt", ">", clock.now())
      .where("invitation.acceptedAt", "is", null)
      .where("invitation.withdrawnAt", "is", null)
      .returning([
        "invitation.id",
        "invitation.personId",
        "invitation.roles",
        "invitation.email",
        "person.userId",
        // I-ID-3: this login may already be another person here, under an older address.
        (select) =>
          select
            .exists(
              select
                .selectFrom("tenancy.person as other")
                .select("other.id")
                .where("other.orgId", "=", orgId)
                .where("other.userId", "=", session.userId)
                .whereRef("other.id", "<>", "invitation.personId"),
            )
            .as("isSomebodyElse"),
      ])
      .executeTakeFirst();
    if (!invitation) throw new AppError("INVITATION_INVALID");
    const user = await getUser(unitOfWork, session.userId);
    if (user.email !== invitation.email) throw new AppError("INVITATION_EMAIL_MISMATCH");
    if (!user.isEmailVerified) throw new AppError("EMAIL_NOT_VERIFIED");
    if (invitation.isSomebodyElse) throw new AppError("ALREADY_MEMBER");
    if (invitation.userId !== null && invitation.userId !== user.id) {
      throw new AppError("INVITATION_INVALID");
    }
    await admitMember(unitOfWork, {
      personId: invitation.personId,
      userId: user.id,
      roles: invitation.roles as Role[],
      now: clock.now(),
    });
    await setActiveOrganization(unitOfWork, session.id, orgId);
    return {
      result: { organizationId: orgId },
      audit: {
        targetIds: [invitation.personId, invitation.id],
        changes: { status: { from: "invited", to: "active" } },
      },
    };
  },
);

export const invitationCommands = [inviteMember, acceptInvitation];
