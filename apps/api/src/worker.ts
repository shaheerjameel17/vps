// The Worker entry: the only file that knows Cloudflare (ADR-007 §6).
import type {
  ExportedHandler,
  Fetcher,
  Hyperdrive,
  Request as WorkerRequest,
  Response as WorkerResponse,
  SendEmail,
} from "@cloudflare/workers-types";
import { consoleLogger, parseConfig, systemClock } from "@vps/server-platform/kernel";
import { createApp, internalPaths } from "./app";
import { compose } from "./compose";

type WorkerEnvironment = Record<string, unknown> & {
  DATABASE: Hyperdrive;
  DATABASE_MAINTENANCE: Hyperdrive;
  ASSETS?: Fetcher;
  /** Cloudflare's mail service. Locally there is the mail catcher instead. */
  EMAIL?: SendEmail;
  /** This Worker itself. */
  SELF: Fetcher;
};

/** One of the two "crons" in wrangler.jsonc. A quiet hour in Europe and America. */
const cleanUpCron = "30 3 * * *";

/** The settings do not change while an isolate lives, so they are read once. */
let started: ReturnType<typeof start> | undefined;

function start(env: WorkerEnvironment) {
  const config = parseConfig({
    ...env,
    DATABASE_URL: env.DATABASE.connectionString,
    DATABASE_MAINTENANCE_URL: env.DATABASE_MAINTENANCE.connectionString,
  });
  const { EMAIL: email } = env;
  const app = createApp(
    compose({ config, logger: consoleLogger, clock: systemClock, email }),
  );
  return { app, config };
}

export default {
  async fetch(request, env, context) {
    started ??= start(env);
    const { ASSETS: assets } = env;
    const response = await started.app.fetch(request as unknown as Request, {
      background: (work) => context.waitUntil(work),
      ...(assets
        ? {
            serveAsset: async (asset: Request) =>
              (await assets.fetch(
                asset as unknown as WorkerRequest,
              )) as unknown as Response,
          }
        : {}),
    });
    return response as unknown as WorkerResponse;
  },
  /**
   * Every minute: retries, scheduled jobs and whatever a request left behind (ADR-009). Once a
   * day at the time of `cleanUpCron`: old rows go (PLT-169). This handler runs anywhere on
   * earth, and only a request is placed beside the database. So it sends itself one.
   */
  async scheduled({ cron }, env) {
    const { config } = (started ??= start(env));
    const path = cron === cleanUpCron ? internalPaths.cleanUp : internalPaths.jobs;
    const response = await env.SELF.fetch(config.baseUrl + path, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.jobsSecret}` },
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`${path} answered ${response.status}.`);
  },
} satisfies ExportedHandler<WorkerEnvironment>;
