import type { Logger } from "../../kernel/public";

const senderName = "Vulto";

/** Email leaves only through this interface, and only from a job (ARC-003 §4). */
export interface Mailer {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}

/** Hands each message to the local mail catcher over HTTP. */
export function createMailCatcherMailer(options: {
  httpUrl: string;
  from: string;
}): Mailer {
  return {
    send: async ({ to, subject, text }) => {
      const response = await fetch(new URL("/api/v1/send", options.httpUrl), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          From: { Email: options.from, Name: senderName },
          To: [{ Email: to }],
          Subject: subject,
          Text: text,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error(`The mail service answered ${response.status}.`);
    },
  };
}

/** The part of Cloudflare's `send_email` binding that is used, so that nothing here needs it. */
export type EmailBinding = {
  send: (message: {
    from: { email: string; name: string };
    to: string;
    subject: string;
    text: string;
  }) => Promise<unknown>;
};

export function createBindingMailer(options: {
  binding: EmailBinding;
  from: string;
}): Mailer {
  const from = { email: options.from, name: senderName };
  return {
    send: async (message) => {
      await options.binding.send({ from, ...message });
    },
  };
}

/** Everywhere but on production, a mail to anybody else is dropped (PLT-174). */
export function onlyTo(
  allowedRecipients: readonly string[],
  mailer: Mailer,
  logger: Logger,
): Mailer {
  return {
    send: async (message) => {
      if (allowedRecipients.includes(message.to.toLowerCase())) {
        return mailer.send(message);
      }
      logger.info({
        event: "mail.dropped",
        reason: "The recipient is not allowed here.",
      });
    },
  };
}
