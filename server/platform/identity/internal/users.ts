import { sql } from "kysely";
import { newUuid, type Database, type UnitOfWork } from "../../kernel/public";
import type { DB } from "../db/types";

/** Our own row for a login, made when its first session starts (DOM-002 §2). */
export async function ensureUser(database: Database, authUserId: string): Promise<void> {
  await database
    .unscoped<DB>()
    .insertInto("identity.user")
    .columns(["id", "authSubject", "email", "displayName"])
    .expression((tables) =>
      tables
        .selectFrom("identity.authUser")
        .select([sql<string>`${newUuid()}::uuid`.as("id"), "id as authSubject"])
        .select(["email", "name"])
        .where("id", "=", authUserId),
    )
    // Two sessions can be the first one. Both the login and its address are unique.
    .onConflict((conflict) => conflict.doNothing())
    .execute();
}

export function readUser(database: Database, authUserId: string) {
  return database
    .unscoped<DB>()
    .selectFrom("identity.user")
    .select(["id", "status", "lastOrganizationId"])
    .where("authSubject", "=", authUserId)
    .executeTakeFirstOrThrow();
}

export type UserProfile = {
  id: string;
  email: string;
  displayName: string;
  isEmailVerified: boolean;
  hasTwoFactor: boolean;
};

/** What other modules may know of the login of a person. */
export function getUser(unitOfWork: UnitOfWork, userId: string): Promise<UserProfile> {
  return unitOfWork
    .tables<DB>()
    .selectFrom("identity.user as user")
    .innerJoin("identity.authUser as login", "login.id", "user.authSubject")
    .select([
      "user.id",
      "user.email",
      "user.displayName",
      "login.emailVerified as isEmailVerified",
      "login.twoFactorEnabled as hasTwoFactor",
    ])
    .where("user.id", "=", userId)
    .executeTakeFirstOrThrow();
}

/** The caller has proved that the person is a member. */
export async function setActiveOrganization(
  unitOfWork: UnitOfWork,
  sessionId: string,
  organizationId: string,
): Promise<void> {
  await unitOfWork
    .tables<DB>()
    .with("session", (tables) =>
      tables
        .updateTable("identity.authSession")
        .set({ activeOrganizationId: organizationId })
        .where("id", "=", sessionId),
    )
    .updateTable("identity.user")
    .set({ lastOrganizationId: organizationId })
    .where("id", "=", unitOfWork.userId)
    .execute();
}

export async function listSessions(
  database: Database,
  current: { id: string; user: string },
) {
  const sessions = await database
    .unscoped<DB>()
    .selectFrom("identity.authSession")
    .select(["id", "createdAt", "expiresAt", "userAgent"])
    .where("userId", "=", current.user)
    .where("expiresAt", ">", new Date())
    .orderBy("createdAt", "desc")
    .execute();
  return sessions.map((session) => ({
    ...session,
    isCurrent: session.id === current.id,
  }));
}

export async function revokeSession(
  database: Database,
  authUserId: string,
  sessionId: string,
): Promise<void> {
  await database
    .unscoped<DB>()
    .deleteFrom("identity.authSession")
    .where("id", "=", sessionId)
    .where("userId", "=", authUserId)
    .execute();
}
