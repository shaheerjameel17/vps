import { commands, errorEnvelopeSchema, headers, queries } from "@vps/contracts";
import {
  AppError,
  parseConfig,
  systemClock,
  type LogEntry,
  type RegisteredQuery,
} from "@vps/server-platform/kernel";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp, internalPaths, type AppDependencies } from "../src/app";
import { buildOpenApi } from "../src/openapi";

const baseUrl = "http://localhost:4100";
const config = parseConfig({
  VPS_ENV: "test",
  VPS_BASE_URL: baseUrl,
  DATABASE_URL: "postgres://vps_app:pw@127.0.0.1:1/none",
  DATABASE_MAINTENANCE_URL: "postgres://vps_maintenance:pw@127.0.0.1:1/none",
  MAIL_HTTP_URL: "http://127.0.0.1:1",
  MAIL_FROM: "no-reply@vulto.example.com",
  AUTH_SECRET: "x".repeat(32),
  JOBS_SECRET: "j".repeat(32),
});
const lines: LogEntry[] = [];
const logger = {
  info: (entry: LogEntry) => void lines.push(entry),
  error: (entry: LogEntry) => void lines.push(entry),
};
const noDatabase = () => {
  throw new Error("secret-value kim@example.com");
};
const dependencies: AppDependencies = {
  config,
  logger,
  clock: systemClock,
  commands: commands.map((definition) => ({
    definition,
    handle: async () => ({ result: {}, audit: { targetIds: [], changes: {} } }),
  })),
  queries: queries.map((definition): RegisteredQuery => ({
    definition,
    handle: async () => ({}),
  })),
  ports: {
    loadMembership: async () => null,
    holds: () => false,
    auditStatement: noDatabase,
  },
  countAttempt: async () => undefined,
  openDatabase: noDatabase,
  createAuthProvider: () => ({
    getSession: async () => null,
    answer: async () => {
      throw new AppError("AUTHENTICATION_FAILED");
    },
    finishRedirect: async () => new Response(null, { status: 302 }),
  }),
  drainJobs: async () => 7,
  cleanUp: async () => undefined,
};
const app = createApp(dependencies);
const call = (path: string, init?: RequestInit) =>
  app.request(baseUrl + path, init, { background: () => undefined });
const post = (path: string, init: RequestInit = {}) =>
  call(path, { method: "POST", headers: { Origin: baseUrl }, ...init });

beforeEach(() => {
  lines.length = 0;
});

describe("API", () => {
  it("answers GET /health", async () => {
    const response = await call("/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it.each([
    [404, "NOT_FOUND", () => call("/v1/unknown")],
    [404, "NOT_FOUND", () => call("/anything")],
    [404, "NOT_FOUND", () => post("/v1/commands/tenancy.unknown")],
    [
      403,
      "ORIGIN_REFUSED",
      () => post("/v1/commands/tenancy.inviteMember", { headers: {} }),
    ],
    [
      403,
      "ORIGIN_REFUSED",
      () => post("/v1/unknown", { headers: { Origin: "https://evil.example.org" } }),
    ],
    [
      413,
      "PAYLOAD_TOO_LARGE",
      () =>
        post("/v1/commands/tenancy.inviteMember", {
          body: "x".repeat(101 * 1024),
          headers: { Origin: baseUrl, "Content-Length": String(101 * 1024) },
        }),
    ],
    [500, "INTERNAL", () => call("/v1/me")],
  ])("ARC-003 §7 answers %i %s in the error envelope", async (status, code, request) => {
    const response = await request();
    expect(response.status).toBe(status);
    const body = errorEnvelopeSchema.parse(await response.json());
    expect(body.error.code).toBe(code);
    expect(response.headers.get(headers.requestId)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("ARC-007 §5 sends the security headers with every answer, errors included", async () => {
    for (const response of [await call("/health"), await call("/v1/unknown")]) {
      const policy = response.headers.get("Content-Security-Policy") ?? "";
      expect(policy).toContain("default-src 'none'");
      expect(policy).toContain("script-src 'self';");
      expect(policy).toContain("frame-ancestors 'none'");
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.has("Strict-Transport-Security")).toBe(false);
    }
  });

  it.each([
    ["staging", "noindex"],
    ["production", null],
    ["test", null],
  ] as const)("PLT-2 in mode %s X-Robots-Tag is %s", async (mode, expected) => {
    const other = createApp({ ...dependencies, config: { ...config, mode } });
    for (const path of ["/health", "/v1/unknown", "/anything"]) {
      const response = await other.request(baseUrl + path);
      expect(response.headers.get("X-Robots-Tag")).toBe(expected);
    }
  });

  it("ARC-008 §6 logs one line per request, and never an error's own text", async () => {
    await call("/v1/people/kim-lee?email=kim@example.com");
    expect(lines.map(({ event }) => event)).toEqual(["request.failed", "request"]);
    expect(lines[1]).toMatchObject({
      method: "GET",
      route: "/v1/people/{publicId}",
      status: 500,
    });
    expect(JSON.stringify(lines)).not.toMatch(/kim|example\.com|secret-value/);
  });
});

describe("PLT-174 the addresses that run the jobs", () => {
  const right = `Bearer ${config.jobsSecret}`;
  const described = async (response: Response) => ({
    status: response.status,
    body: await response.text(),
    headers: [...response.headers].filter(
      ([name]) => name !== headers.requestId.toLowerCase(),
    ),
  });

  it("answer whoever has the secret", async () => {
    const jobs = await call(internalPaths.jobs, {
      method: "POST",
      headers: { Authorization: right },
    });
    expect([jobs.status, await jobs.json()]).toEqual([200, { done: 7 }]);
    const cleanUp = await call(internalPaths.cleanUp, {
      method: "POST",
      headers: { Authorization: right },
    });
    expect(cleanUp.status).toBe(200);
    expect(lines.map(({ route }) => route)).toEqual(Object.values(internalPaths));
    expect(JSON.stringify(lines)).not.toContain(config.jobsSecret);
  });

  it.each(
    Object.values(internalPaths).flatMap((path) => [
      [path, "POST", undefined],
      [path, "POST", "Bearer "],
      [path, "POST", `Bearer ${"k".repeat(32)}`],
      [path, "POST", right.slice(0, -1)],
      [path, "POST", config.jobsSecret],
      [path, "GET", right],
      [path, "PUT", right],
    ]),
  )("%s with %s %s answers like an unknown address", async (path, method, given) => {
    const headers = new Headers(given ? { Authorization: given } : {});
    const init = { method, headers };
    const refused = await described(await call(path, init));
    const unknown = await described(await call("/internal/unknown", init));
    expect(refused).toEqual(unknown);
    expect(refused.status).toBe(404);
    // The log does not tell them apart either.
    const [first, second] = lines.map(({ route, status }) => ({ route, status }));
    expect(first).toEqual(second);
  });
});

describe("ADR-010 OpenAPI", () => {
  it("describes every command and query of the contracts", () => {
    const { paths } = buildOpenApi();
    expect(Object.keys(paths ?? {}).sort()).toEqual(
      [
        ...commands.map(({ name }) => `/v1/commands/${name}`),
        ...queries.map(({ path }) => path),
      ].sort(),
    );
    const invite = paths?.["/v1/commands/tenancy.inviteMember"]?.post;
    expect(invite?.requestBody).toMatchObject({
      content: { "application/json": { schema: { additionalProperties: false } } },
    });
  });
});
