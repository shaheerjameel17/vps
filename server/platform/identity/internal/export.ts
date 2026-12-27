import type { Database } from "../../kernel/public";
import type { DB } from "../db/types";

/**
 * Everything another sign-in provider needs to take a login over (ADR-008 §5): the address,
 * the scrypt password hash (`salt:key`, N 16384, r 16, p 1, 64 bytes), linked providers and
 * the public half of each passkey. Two-factor secrets stay behind and are set up again.
 */
export async function exportUser(database: Database, email: string) {
  const db = database.unscoped<DB>();
  const login = await db
    .selectFrom("identity.authUser as login")
    .leftJoin("identity.user as user", "user.authSubject", "login.id")
    .select([
      "login.id as authSubject",
      "user.id as userId",
      "login.email",
      "login.name",
      "login.emailVerified",
      "login.twoFactorEnabled",
      "login.createdAt",
    ])
    .where("login.email", "=", email.toLowerCase())
    .executeTakeFirst();
  if (!login) return null;
  const [accounts, passkeys] = await Promise.all([
    db
      .selectFrom("identity.authAccount")
      .select(["providerId", "accountId", "password as passwordHash", "createdAt"])
      .where("userId", "=", login.authSubject)
      .execute(),
    db
      .selectFrom("identity.authPasskey")
      .select(["name", "credentialId", "publicKey", "counter", "transports", "createdAt"])
      .where("userId", "=", login.authSubject)
      .execute(),
  ]);
  return { ...login, accounts, passkeys };
}
