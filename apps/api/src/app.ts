import { auth as authEndpoints, headers } from "@vps/contracts";
import type { AuthProvider } from "@vps/server-platform/identity";
import {
  AppError,
  describeError,
  executeCommand,
  executeQuery,
  hashActor,
  newUuid,
  parseInput,
  toErrorResponse,
  type Clock,
  type Config,
  type CountAttempt,
  type Database,
  type Execution,
  type Logger,
  type PipelinePorts,
  type RegisteredCommand,
  type RegisteredQuery,
  type Session,
} from "@vps/server-platform/kernel";
import { createHash, timingSafeEqual } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "./security";

/** What the host gives each request: Node in tests, the Worker entry everywhere else. */
export type RequestHost = {
  /** Keeps work going after the response was sent. */
  background: (work: Promise<unknown>) => void;
  /** The built web app. Absent where only the API is served. */
  serveAsset?: (request: Request) => Promise<Response>;
};

export type AppDependencies = {
  config: Config;
  logger: Logger;
  clock: Clock;
  commands: readonly RegisteredCommand[];
  queries: readonly RegisteredQuery[];
  ports: PipelinePorts;
  countAttempt: CountAttempt;
  /** Called once per request that needs data; closed when the request is done. */
  openDatabase: () => Database;
  createAuthProvider: (request: {
    database: Database;
    requestId: string;
    background: RequestHost["background"];
  }) => AuthProvider;
  /** Runs due jobs. Called in the background after a request that queued one. */
  drainJobs: () => Promise<number>;
  /** Deletes old technical rows (PLT-169). */
  cleanUp: () => Promise<void>;
};

type Variables = {
  requestId: string;
  /** For the log line: a pattern or a command name, never the path itself. */
  route: string;
  session: Session | null;
  database: () => Database;
  auth: () => AuthProvider;
};
type AppContext = Context<{ Bindings: RequestHost; Variables: Variables }>;

/** What the Cron Trigger asks for, with the secret JOBS_SECRET (PLT-174). */
export const internalPaths = {
  jobs: "/internal/jobs",
  cleanUp: "/internal/clean-up",
} as const;

const maxBodyBytes = 100 * 1024;

export function createApp(dependencies: AppDependencies) {
  const { config, logger, clock, ports, countAttempt } = dependencies;
  const app = new Hono<{ Bindings: RequestHost; Variables: Variables }>();

  app.use(async (context, next) => {
    const startedAt = performance.now();
    const requestId = newUuid();
    let database: Database | undefined;
    let auth: AuthProvider | undefined;
    const afterResponse: Promise<unknown>[] = [];
    context.set("requestId", requestId);
    context.set("route", "unknown");
    context.set("session", null);
    context.set("database", () => (database ??= dependencies.openDatabase()));
    context.set(
      "auth",
      () =>
        (auth ??= dependencies.createAuthProvider({
          database: context.get("database")(),
          requestId,
          background: (work) => void afterResponse.push(work),
        })),
    );
    await next();
    context.header(headers.requestId, requestId);
    const session = context.get("session");
    logger.info({
      event: "request",
      requestId,
      method: context.req.method,
      route: context.get("route"),
      status: context.res.status,
      milliseconds: Math.round(performance.now() - startedAt),
      statements: database?.statementCount ?? 0,
      organizationId: session?.activeOrganizationId,
      actor: session ? hashActor(session.userId) : undefined,
    });
    const opened = database;
    if (opened) {
      const closed = Promise.allSettled(afterResponse).then(() => opened.close());
      context.env.background(closed);
    }
  });

  app.use(secureHeaders(config));

  // The cookie is SameSite=Lax; this is the second lock against another site (ARC-007 §2).
  app.use("/v1/*", async (context, next) => {
    const isRead = context.req.method === "GET" || context.req.method === "HEAD";
    if (!isRead && context.req.header("Origin") !== config.baseUrl) {
      throw new AppError("ORIGIN_REFUSED");
    }
    await next();
    context.header("Cache-Control", "no-store");
  });

  app.use(
    "/v1/*",
    bodyLimit({
      maxSize: maxBodyBytes,
      onError: () => {
        throw new AppError("PAYLOAD_TOO_LARGE");
      },
    }),
  );

  app.get("/health", (context) => {
    context.set("route", "/health");
    return context.json({ status: "ok" });
  });

  for (const endpoint of Object.values(authEndpoints)) {
    if (typeof endpoint !== "object") continue;
    const path = `/v1/auth${endpoint.path}`;
    app.on(endpoint.method, path, async (context) => {
      context.set("route", path);
      const input = endpoint.method === "GET" ? {} : await readJson(context);
      return context
        .get("auth")()
        .answer(
          endpoint,
          parseInput(endpoint.input, input) as Record<string, unknown>,
          context.req.raw,
        );
    });
  }
  app.get("/v1/auth/callback/:provider{google|microsoft}", (context) => {
    context.set("route", "/v1/auth/callback");
    return context.get("auth")().finishRedirect(context.req.raw);
  });

  for (const command of dependencies.commands) {
    app.post(`/v1/commands/${command.definition.name}`, async (context) => {
      context.set("route", command.definition.name);
      const execution = await executeCommand(
        { database: context.get("database")(), clock, ports, countAttempt },
        command,
        {
          ...(await readRequest(context)),
          idempotencyKey: context.req.header(headers.idempotencyKey) ?? null,
          input: await readJson(context),
        },
      );
      if (execution.hasQueuedJobs) context.env.background(dependencies.drainJobs());
      return respond(context, execution);
    });
  }

  for (const query of dependencies.queries) {
    const path = query.definition.path.replace(/\{(\w+)\}/g, ":$1");
    app.get(path, async (context) => {
      context.set("route", query.definition.path);
      const execution = await executeQuery(
        { database: context.get("database")(), clock, ports },
        query,
        { ...(await readRequest(context)), input: readSearch(context) },
      );
      return respond(context, execution);
    });
  }

  app.all("/v1/*", () => {
    throw new AppError("NOT_FOUND");
  });

  app.get("*", async (context) => {
    if (!context.env.serveAsset) throw new AppError("NOT_FOUND");
    context.set("route", "asset");
    const asset = await context.env.serveAsset(context.req.raw);
    const response = new Response(asset.body, asset);
    // A built file has its own hash in its name. An unknown one gets the app's page instead.
    const isBuiltFile =
      context.req.path.startsWith("/assets/") &&
      !asset.headers.get("Content-Type")?.includes("text/html");
    response.headers.set(
      "Cache-Control",
      isBuiltFile ? "public, max-age=31536000, immutable" : "no-cache",
    );
    return response;
  });

  const isFromTheTimer = secretCheck(`Bearer ${config.jobsSecret}`);
  const internalWork = {
    [internalPaths.jobs]: async () => ({ done: await dependencies.drainJobs() }),
    [internalPaths.cleanUp]: async () => {
      await dependencies.cleanUp();
      return {};
    },
  };
  for (const [path, work] of Object.entries(internalWork)) {
    app.post(path, async (context, next) => {
      // Goes on to "not found", in the answer and in the log.
      if (!isFromTheTimer(context.req.header("Authorization"))) return next();
      context.set("route", path);
      return context.json(await work());
    });
  }

  app.notFound((context) => fail(context, new AppError("NOT_FOUND")));
  app.onError((error, context) => {
    if (!(error instanceof AppError)) {
      logger.error({
        event: "request.failed",
        requestId: context.get("requestId"),
        route: context.get("route"),
        ...describeError(error),
      });
    }
    return fail(context, error);
  });

  async function readRequest(context: AppContext) {
    const session = await context.get("auth")().getSession(context.req.raw.headers);
    context.set("session", session);
    return {
      session,
      claimedOrganizationId: context.req.header(headers.organization) ?? null,
      requestId: context.get("requestId"),
    };
  }

  return app;
}

/** Compares two hashes, so that the time it takes says nothing, not even the length. */
function secretCheck(expected: string): (given: string | undefined) => boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  const expectedDigest = digest(expected);
  return (given = "") => timingSafeEqual(digest(given), expectedDigest);
}

function respond(context: AppContext, execution: Execution<unknown>): Response {
  if (execution.membershipVersion !== null) {
    context.header(headers.membershipVersion, String(execution.membershipVersion));
  }
  return context.json(execution.response as object);
}

function fail(context: AppContext, error: unknown): Response {
  const { status, body } = toErrorResponse(error);
  return context.json(body, status as 500);
}

async function readJson(context: AppContext): Promise<unknown> {
  const type = context.req.header("Content-Type")?.split(";")[0]?.trim();
  if (type !== "application/json") {
    throw new AppError("VALIDATION_FAILED", {
      issues: [{ path: "Content-Type", message: "Send application/json." }],
    });
  }
  try {
    return await context.req.json();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("VALIDATION_FAILED", {
      issues: [{ path: "", message: "The body is not JSON." }],
    });
  }
}

/** Path parts and query fields as one input. A field sent twice stays a list, and is refused. */
function readSearch(context: AppContext): Record<string, unknown> {
  const search = Object.fromEntries(
    Object.entries(context.req.queries()).map(([name, values]) => [
      name,
      values?.length === 1 ? values[0] : values,
    ]),
  );
  return { ...search, ...context.req.param() };
}
