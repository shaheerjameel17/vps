import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { z } from "zod";
import {
  enqueue,
  handleJob,
  type JobDefinition,
  type JobHandler,
  type Mailer,
} from "../../jobs/public";
import type { Config, Database } from "../../kernel/public";
import type { DB } from "../db/types";

const mailKinds = ["verify-email", "reset-password", "already-registered"] as const;
export type MailKind = (typeof mailKinds)[number];

const authMail = {
  name: "identity.sendMail",
  version: 1,
  payload: z.strictObject({
    kind: z.enum(mailKinds),
    /** Encrypted: a copy of the job table must not open anybody's account. */
    sealedToken: z.string().nullable(),
  }),
} satisfies JobDefinition;

/** Queued on its own: the person got the same answer already, whether or not a mail is due. */
export async function queueMail(
  request: { config: Config; database: Database; requestId: string },
  mail: { kind: MailKind; authUserId: string; token?: string | undefined },
): Promise<void> {
  const sealedToken =
    mail.token === undefined
      ? null
      : await symmetricEncrypt({ key: request.config.authSecret, data: mail.token });
  await request.database.transaction(
    { organizationId: null, userId: null, requestId: request.requestId },
    (unitOfWork) =>
      enqueue(unitOfWork, authMail, {
        aggregateId: mail.authUserId,
        payload: { kind: mail.kind, sealedToken },
      }),
  );
}

const texts: Record<MailKind, { subject: string; text: (link: string) => string }> = {
  "verify-email": {
    subject: "Verify your email address",
    text: (link) =>
      `Open this link within an hour to verify your email address:\n\n${link}\n\nIf you did not sign up for Vulto, ignore this message.`,
  },
  "reset-password": {
    subject: "Choose a new password",
    text: (link) =>
      `Open this link within 30 minutes to choose a new password:\n\n${link}\n\nIf you did not ask for this, ignore this message. Your password stays the same.`,
  },
  "already-registered": {
    subject: "You already have a Vulto login",
    text: (link) =>
      `Somebody tried to sign up with this email address, which already has a login. If that was you, sign in, or choose a new password here:\n\n${link}\n\nIf it was not you, ignore this message.`,
  },
};

export function createAuthMailHandler(options: {
  config: Config;
  mailer: Mailer;
}): JobHandler {
  const { config, mailer } = options;
  return handleJob("identity.sendMail", authMail, async (unitOfWork, job) => {
    const { kind, sealedToken } = job.payload;
    const { email } = await unitOfWork
      .tables<DB>()
      .selectFrom("identity.authUser")
      .select("email")
      .where("id", "=", job.aggregateId)
      .executeTakeFirstOrThrow();
    // After the "#", so that a browser never sends the token on to any server by itself.
    const page =
      sealedToken === null
        ? "/forgot-password"
        : `/${kind}#token=${await symmetricDecrypt({ key: config.authSecret, data: sealedToken })}`;
    await mailer.send({
      to: email,
      subject: texts[kind].subject,
      text: texts[kind].text(config.baseUrl + page),
    });
  });
}
