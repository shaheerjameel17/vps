import { expect, it, vi } from "vitest";
import type { LogEntry } from "../../kernel/public";
import { createBindingMailer, onlyTo } from "../public";

const message = { subject: "Hello", text: "A link." };

it("PLT-174 hands a mail to the binding of the host", async () => {
  const send = vi.fn(async () => ({ messageId: "1" }));
  const mailer = createBindingMailer({
    binding: { send },
    from: "no-reply@vulto.example.com",
  });
  await mailer.send({ to: "kim@example.com", ...message });
  expect(send).toHaveBeenCalledExactlyOnceWith({
    from: { email: "no-reply@vulto.example.com", name: "Vulto" },
    to: "kim@example.com",
    ...message,
  });
});

it("PLT-174 a mail that the service refuses fails its job, which tries again", async () => {
  const send = async () => Promise.reject(new Error("E_RATE_LIMIT_EXCEEDED"));
  const mailer = createBindingMailer({ binding: { send }, from: "a@example.com" });
  await expect(mailer.send({ to: "kim@example.com", ...message })).rejects.toThrow();
});

it("PLT-174 drops a mail to anybody who is not on the list, and logs no address", async () => {
  const lines: LogEntry[] = [];
  const logger = {
    info: (entry: LogEntry) => void lines.push(entry),
    error: (entry: LogEntry) => void lines.push(entry),
  };
  const send = vi.fn(async () => undefined);
  const mailer = onlyTo(["kim@example.com"], { send }, logger);
  await mailer.send({ to: "Kim@Example.com", ...message });
  expect(send).toHaveBeenCalledTimes(1);
  expect(lines).toEqual([]);
  for (const to of ["sam@example.org", "kim@example.com.example.org", ""]) {
    await mailer.send({ to, ...message });
  }
  expect(send).toHaveBeenCalledTimes(1);
  expect(lines.map(({ event }) => event)).toEqual(Array(3).fill("mail.dropped"));
  expect(JSON.stringify(lines)).not.toMatch(/sam|kim|@/);
});
