// The Worker entry: the only file that knows Cloudflare (ADR-007 §6).
import type {
  ExportedHandler,
  Fetcher,
  Hyperdrive,
  Request as WorkerRequest,
  Response as WorkerResponse,
} from "@cloudflare/workers-types";
import { consoleLogger, parseConfig, systemClock } from "@vps/server-platform/kernel";
import { createApp } from "./app";
import { compose } from "./compose";

type WorkerEnvironment = Record<string, unknown> & {
  DATABASE: Hyperdrive;
  DATABASE_MAINTENANCE: Hyperdrive;
  ASSETS?: Fetcher;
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
  const dependencies = compose({ config, logger: consoleLogger, clock: systemClock });
  const { drainJobs, cleanUp } = dependencies;
  return { app: createApp(dependencies), drainJobs, cleanUp };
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
   * day at the time of `cleanUpCron`: old rows go (PLT-169).
   */
  async scheduled({ cron }, env) {
    started ??= start(env);
    await (cron === cleanUpCron ? started.cleanUp() : started.drainJobs());
  },
} satisfies ExportedHandler<WorkerEnvironment>;
