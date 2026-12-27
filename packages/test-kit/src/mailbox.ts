import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type Mail = { to: string; subject: string; text: string };

export type Mailbox = {
  url: string;
  messages: Mail[];
  /** The token in the newest message to this address, as its link carries it. */
  token: (to: string) => string;
  close: () => Promise<void>;
};

/** Stands in for the mail catcher and keeps each message in memory. */
export async function openMailbox(): Promise<Mailbox> {
  const messages: Mail[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const mail = JSON.parse(Buffer.concat(chunks).toString()) as {
        To: [{ Email: string }];
        Subject: string;
        Text: string;
      };
      messages.push({ to: mail.To[0].Email, subject: mail.Subject, text: mail.Text });
      response.end("{}");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    messages,
    token: (to) => {
      const mail = messages.findLast((message) => message.to === to);
      const token = /#token=(\S+)/.exec(mail?.text ?? "")?.[1];
      if (!token) throw new Error("The newest message to this address has no link.");
      return token;
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
