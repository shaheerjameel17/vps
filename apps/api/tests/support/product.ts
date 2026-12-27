// The whole product in Node, over a database of its own: the same app the Worker serves.
import { createApiClient } from "@vps/api-client";
import { auth, people, tenancy, type Role } from "@vps/contracts";
import {
  limits,
  newUuid,
  parseConfig,
  systemClock,
  type Clock,
  type LogEntry,
} from "@vps/server-platform/kernel";
import {
  createTestDatabase,
  openMailbox,
  seedPassword,
  type Mail,
  type Mailbox,
  type SeedOrganization,
  type TestDatabase,
} from "@vps/test-kit";
import { createApp } from "../../src/app";
import { compose } from "../../src/compose";

export const baseUrl = "http://localhost:4100";
export const password = "correct horse battery";

export type Product = Awaited<ReturnType<typeof startProduct>>;
export type Visitor = ReturnType<typeof createVisitor>;

export async function startProduct(
  options: {
    settings?: Record<string, string>;
    clock?: Clock;
    /** For a file that sends more commands as one person than anybody could. */
    isCrowded?: boolean;
    /** A staging without any mail route (PLT-2). */
    hasNoMail?: boolean;
  } = {},
) {
  const database: TestDatabase = await createTestDatabase();
  const mailbox: Mailbox = await openMailbox();
  const lines: LogEntry[] = [];
  // The mail catcher is for local work only. Elsewhere a mail goes through the host's binding.
  const isLocal = ["local", "test"].includes(options.settings?.VPS_ENV ?? "local");
  const email =
    isLocal || options.hasNoMail
      ? undefined
      : { send: async (mail: Mail) => void mailbox.messages.push(mail) };
  const config = parseConfig({
    VPS_ENV: "local",
    VPS_BASE_URL: baseUrl,
    DATABASE_URL: database.urls.app,
    DATABASE_MAINTENANCE_URL: database.urls.maintenance,
    ...(email ? { EMAIL: email } : {}),
    ...(isLocal ? { MAIL_HTTP_URL: mailbox.url } : {}),
    MAIL_FROM: "no-reply@vulto.example.com",
    AUTH_SECRET: "a-secret-that-only-this-test-uses",
    JOBS_SECRET: "another-secret-that-only-this-test-uses",
    ...options.settings,
  });
  const dependencies = compose({
    config,
    email,
    clock: options.clock ?? systemClock,
    ...(options.isCrowded
      ? { limits: { ...limits, command: { attempts: 100_000, seconds: 60 } } }
      : {}),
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

  const visitor = () => {
    visitors += 1;
    return createVisitor((path, init) => {
      const headers = new Headers(init.headers);
      headers.set("cf-connecting-ip", `203.0.113.${visitors % 250}`);
      return app.request(config.baseUrl + path, { ...init, headers }, { background });
    }, config.baseUrl);
  };

  /** Signs up, verifies the address and signs in. */
  async function signedIn(email: string, name = "Test Person") {
    const person = visitor();
    await person.auth(auth.signUp, { name, email, password });
    await settled();
    await person.auth(auth.verifyEmail, { token: mailbox.token(email) });
    await person.auth(auth.signIn, { email, password });
    return person;
  }

  /** Signs in as a person of the sample companies, and works in that company. */
  async function seeded(organization: SeedOrganization, fullName: string) {
    const person = organization.people.find((entry) => entry.fullName === fullName);
    if (!person) throw new Error(`Nobody in the sample data is called ${fullName}.`);
    const browser = visitor();
    await browser.auth(auth.signIn, { email: person.email, password: seedPassword });
    await browser.command(tenancy.switchOrganization, {
      organizationId: organization.id,
    });
    browser.organizationId = organization.id;
    return Object.assign(browser, { person });
  }

  /** A signed-in Owner with a new company, active in it. */
  async function owner(email: string, company = "Example Company") {
    const person = await signedIn(email);
    const organizationId = await createCompany(person, company);
    return Object.assign(person, { organizationId });
  }

  async function createCompany(person: Visitor, name: string): Promise<string> {
    const organizationId = newUuid();
    await person.command(tenancy.createOrganization, {
      organizationId,
      name,
      reportingTimezone: "Europe/London",
      reportingCurrency: "GBP",
    });
    person.organizationId = organizationId;
    return organizationId;
  }

  /** Invites a person, who opens the link and joins. */
  async function join(
    host: Visitor,
    email: string,
    roles: Extract<Role, "owner" | "admin" | "member">[],
    guest?: Visitor,
  ) {
    const joining = guest ?? (await signedIn(email));
    const { result } = await host.command(tenancy.inviteMember, {
      email,
      fullName: "Invited Person",
      roles,
    });
    await settled();
    await joining.command(tenancy.acceptInvitation, { token: mailbox.token(email) });
    joining.organizationId = host.organizationId;
    return { visitor: joining, personId: result.personId };
  }

  return {
    app,
    config,
    createCompany,
    join,
    owner,
    database,
    dependencies,
    lines,
    mailbox,
    seeded,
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

/** The directory as an Owner or Admin sees it, with every field. */
export async function directory(visitor: Visitor, input: { status?: "inactive" } = {}) {
  const { items } = await visitor.query(people.people, input);
  return items.filter((item) => "id" in item);
}

/** A browser of its own: cookies, network address and the typed client. */
export function createVisitor(
  request: (path: string, init: RequestInit) => Response | Promise<Response>,
  origin: string,
) {
  const cookies = new Map<string, string>();
  const state = { organizationId: null as string | null, responses: [] as Response[] };
  const send = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (!headers.has("Origin")) headers.set("Origin", origin);
    const jar = [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    if (jar) headers.set("Cookie", jar);
    const response = await request(path, { ...init, headers });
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
    query: client.query,
    command: client.command,
  });
}
