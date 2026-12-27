// The real application in this process, over a database of its own that is dropped at the end.
import { randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import { auth, tenancy } from "@vps/contracts";
import { limits, parseConfig, systemClock } from "@vps/server-platform/kernel";
import {
  openMailbox,
  seedPassword,
  seedTenants,
  type SeedOrganization,
  type Tier,
} from "@vps/test-kit";
import { createApp } from "../../apps/api/src/app";
import { compose } from "../../apps/api/src/compose";
import { createApiClient } from "../../packages/api-client/src";
import { dropDatabase, withClient } from "../db/admin";
import { ensureTemplate, urlsFor } from "../db/test-template";
import { databaseUrls, withDatabase } from "../environment";

export type Sample = {
  milliseconds: number;
  statements: number;
  /** The body as it travels, compressed. */
  bytes: number;
};
export type Product = Awaited<ReturnType<typeof startProduct>>;
export type Visitor = Awaited<ReturnType<Product["seeded"]>>;

const baseUrl = "http://localhost:4100";

/** The application over one database, as one role. */
export async function startProduct(databaseUrl: string, maintenanceUrl: string) {
  const mailbox = await openMailbox();
  let statements = 0;
  const samples = new Map<string, Sample[]>();
  const config = parseConfig({
    VPS_ENV: "local",
    VPS_BASE_URL: baseUrl,
    DATABASE_URL: databaseUrl,
    DATABASE_MAINTENANCE_URL: maintenanceUrl,
    MAIL_HTTP_URL: mailbox.url,
    MAIL_FROM: "no-reply@vulto.example.com",
    AUTH_SECRET: "a-secret-that-only-this-measurement-uses",
    JOBS_SECRET: "another-secret-that-only-this-measurement-uses",
    SIGN_UP_OPEN: "true",
  });
  const app = createApp(
    compose({
      config,
      clock: systemClock,
      // The measurements send more commands as one person than anybody could.
      limits: { ...limits, command: { attempts: 1_000_000, seconds: 60 } },
      logger: {
        info: (entry) => {
          if (entry.event === "request") statements = Number(entry.statements);
        },
        error: (entry) => console.error(entry),
      },
    }),
  );
  const running = new Set<Promise<unknown>>();
  const background = (work: Promise<unknown>) => {
    running.add(work);
    void work.finally(() => running.delete(work));
  };
  let visitors = 0;

  function visitor() {
    visitors += 1;
    const address = `203.0.113.${visitors % 250}`;
    const cookies = new Map<string, string>();
    const state = {
      organizationId: null as string | null,
      /** What the next requests are counted under. Without a label they are not counted. */
      label: null as string | null,
    };
    const send = async (path: string, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      headers.set("Origin", baseUrl);
      headers.set("cf-connecting-ip", address);
      headers.set("Cookie", [...cookies].map((pair) => pair.join("=")).join("; "));
      const startedAt = performance.now();
      const response = await app.request(
        baseUrl + path,
        { ...init, headers },
        { background },
      );
      const body = Buffer.from(await response.arrayBuffer());
      const milliseconds = performance.now() - startedAt;
      const sample = { milliseconds, statements, bytes: gzipSync(body).length };
      // Connections close and mails go out after the answer. The next request waits for it.
      while (running.size > 0) await Promise.all(running);
      if (state.label && response.ok) {
        const all = samples.get(state.label) ?? [];
        all.push(sample);
        samples.set(state.label, all);
      }
      for (const line of response.headers.getSetCookie()) {
        const [name = "", value = ""] = (line.split(";")[0] ?? "").split(/=(.*)/s);
        cookies.set(name, value);
      }
      return new Response(body, response);
    };
    const client = createApiClient({
      fetch: (path, init) => send(String(path), init),
      organizationId: () => state.organizationId,
    });
    return Object.assign(state, client);
  }

  async function seeded(organization: SeedOrganization, fullName: string) {
    const person = organization.people.find((entry) => entry.fullName === fullName);
    if (!person) throw new Error(`Nobody in the sample data is called ${fullName}.`);
    const browser = visitor();
    await browser.auth(auth.signIn, { email: person.email, password: seedPassword });
    await browser.command(tenancy.switchOrganization, {
      organizationId: organization.id,
    });
    browser.organizationId = organization.id;
    return browser;
  }

  /** Somebody new, with a verified address. */
  async function newcomer(email: string) {
    const browser = visitor();
    await browser.auth(auth.signUp, {
      name: "New Person",
      email,
      password: seedPassword,
    });
    await browser.auth(auth.verifyEmail, { token: mailbox.token(email) });
    await browser.auth(auth.signIn, { email, password: seedPassword });
    return browser;
  }

  return { seeded, newcomer, mailbox, samples, stop: () => mailbox.close() };
}

/** Runs `work` on a seeded, analyzed clone of the migrated template. */
export async function withSeededDatabase(
  tier: Tier,
  work: (
    urls: ReturnType<typeof urlsFor>,
    organizations: [SeedOrganization, SeedOrganization],
  ) => Promise<void>,
): Promise<void> {
  const template = await ensureTemplate();
  const name = `vps_perf_${randomBytes(4).toString("hex")}`;
  const urls = urlsFor(name);
  const owner = decodeURIComponent(new URL(databaseUrls().owner).username);
  try {
    await withClient(urls.admin, (admin) =>
      admin.query(`create database ${name} template ${template} owner "${owner}"`),
    );
    const organizations = await withClient(urls.owner, (client) =>
      seedTenants((text, values) => client.query(text, values), tier),
    );
    await withClient(withDatabase(urls.admin, name), (admin) =>
      admin.query("vacuum analyze"),
    );
    await work(urls, organizations);
  } finally {
    await withClient(urls.admin, (admin) => dropDatabase(admin, name));
  }
}
