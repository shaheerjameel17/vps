/** Email leaves only through this interface, and only from a job (ARC-003 §4). */
export interface Mailer {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}

/** Hands each message to the local mail catcher over HTTP. There is no real provider yet. */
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
          From: { Email: options.from, Name: "Vulto" },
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
