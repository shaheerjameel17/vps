// The whole product in Node, over a database of its own: the same app the Worker serves.
import { createApiClient } from "@vps/api-client";
import { auth, type CommandDefinition, type QueryDefinition } from "@vps/contracts";
import {
  parseConfig,
  systemClock,
  type Clock,
  type LogEntry,
} from "@vps/server-platform/kernel";
import {
  createTestDatabase,
  openMailbox,
  type Mailbox,
  type TestDatabase,
} from "@vps/test-kit";
import { createApp } from "../../src/app";
import { compose } from "../../src/compose";

export const baseUrl = "http://localhost:4100";
export const password = "correct horse battery";

export type Product = Awaited<ReturnType<typeof startProduct>>;
export type Visitor = ReturnType<Product["visitor"]>;

export async function startProduct(
  options: { settings?: Record<string, string>; clock?: Clock } = {},
) {
  const database: TestDatabase = await createTestDatabase();
  const mailbox: Mailbox = await openMailbox();
  const lines: LogEntry[] = [];
  const config = parseConfig({
    VPS_ENV: "local",
    VPS_BASE_URL: baseUrl,
    DATABASE_URL: database.urls.app,
    DATABASE_MAINTENANCE_URL: database.urls.maintenance,
    MAIL_HTTP_URL: mailbox.url,
    MAIL_FROM: "no-reply@vulto.example.com",
    AUTH_SECRET: "a-secret-that-only-this-test-uses",
    ...options.settings,
  });
  const dependencies = compose({
    config,
    clock: options.clock ?? systemClock,
    logger: {
      info: (entry) => void lines.push(entry),
      error: (entry) => void lines.push(entry),
    },
  });
  const app = createApp(dependencies);
  const running = new Set<Promise<unknown>>();
  const background = (work: Promise<unknown>) => {
    running.add(work);
    void work.finally(() => running.delete(work));
  };
  let visitors = 0;

  /** Waits for what goes on after the answers: jobs, mails and closing connections. */
  const settled = async () => {
    while (running.size > 0) await Promise.all(running);
  };

  /** A browser of its own: cookies, network address and the typed client. */
  function visitor() {
    const cookies = new Map<string, string>();
    visitors += 1;
    const address = `203.0.113.${visitors % 250}`;
    const state = { organizationId: null as string | null, responses: [] as Response[] };
    const send = async (path: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      headers.set("cf-connecting-ip", address);
      if (!headers.has("Origin")) headers.set("Origin", config.baseUrl);
      const jar = [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
      if (jar) headers.set("Cookie", jar);
      const response = await app.request(
        config.baseUrl + path,
        { ...init, headers },
        { background },
      );
      for (const line of response.headers.getSetCookie()) {
        const [name = "", value = ""] = (line.split(";")[0] ?? "").split(/=(.*)/s);
        if (/max-age=0/i.test(line) || value === "") cookies.delete(name);
        else cookies.set(name, value);
      }
      state.responses.push(response.clone());
      return response;
    };
    const client = createApiClient({
      fetch: (path, init) => send(String(path), init),
      organizationId: () => state.organizationId,
    });
    return Object.assign(state, {
      cookies,
      send,
      auth: client.auth,
      query: <D extends QueryDefinition>(
        definition: D,
        input: Parameters<typeof client.query<D>>[1],
      ) => client.query(definition, input),
      command: <D extends CommandDefinition>(
        definition: D,
        input: Parameters<typeof client.command<D>>[1],
        init?: { idempotencyKey?: string },
      ) => client.command(definition, input, init),
    });
  }

  /** Signs up, verifies the address and signs in. */
  async function signedIn(email: string, name = "Test Person") {
    const person = visitor();
    await person.auth(auth.signUp, { name, email, password });
    await settled();
    await person.auth(auth.verifyEmail, { token: mailbox.token(email) });
    await person.auth(auth.signIn, { email, password });
    return person;
  }

  return {
    app,
    config,
    database,
    dependencies,
    lines,
    mailbox,
    settled,
    signedIn,
    visitor,
    stop: async () => {
      await settled();
      await mailbox.close();
      await database.drop();
    },
  };
}
