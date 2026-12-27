// pnpm dev: the Worker on this machine against the local database, with no cloud account.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { databaseUrls, readEnvironment, repositoryRoot } from "./environment";
import { main, run } from "./run";

const api = join(repositoryRoot, "apps/api");

/** Only what the Worker may know. The owner and admin URLs stay out. */
const workerSettings = [
  "VPS_ENV",
  "VPS_BASE_URL",
  "MAIL_HTTP_URL",
  "MAIL_FROM",
  "AUTH_SECRET",
  "JOBS_SECRET",
  "SIGN_UP_OPEN",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "MICROSOFT_CLIENT_ID",
  "MICROSOFT_CLIENT_SECRET",
];

export function startWorker(env = readEnvironment()): ChildProcess {
  const urls = databaseUrls(env);
  const folder = join(api, ".wrangler");
  mkdirSync(folder, { recursive: true });
  const { port } = new URL(env.VPS_BASE_URL ?? "");
  const settings = join(folder, `settings-${port}.env`);
  const lines = workerSettings.map(
    (name) => `${name}=${JSON.stringify(env[name] ?? "")}`,
  );
  writeFileSync(settings, `${lines.join("\n")}\n`, { mode: 0o600 });
  // Without pnpm in between, a signal to this child reaches Wrangler itself.
  return spawn(
    process.execPath,
    [
      join(api, "node_modules/wrangler/bin/wrangler.js"),
      "dev",
      "--local",
      `--port=${port}`,
      `--inspector-port=${env.VPS_INSPECTOR_PORT}`,
      `--env-file=${settings}`,
      "--show-interactive-dev-session=false",
    ],
    {
      cwd: api,
      stdio: "inherit",
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: "false",
        CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_DATABASE: urls.app,
        CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_DATABASE_MAINTENANCE:
          urls.maintenance,
      },
    },
  );
}

if (process.argv[1] === import.meta.filename) {
  await main(async () => {
    const env = readEnvironment();
    // The Worker serves the built files, so they are built first and again after each change.
    run("pnpm", ["exec", "turbo", "run", "build", "--filter=@vps/web"]);
    const web = spawn(
      process.execPath,
      ["node_modules/vite/bin/vite.js", "build", "--watch", "--logLevel=warn"],
      { cwd: join(repositoryRoot, "apps/web"), stdio: "inherit" },
    );
    const worker = startWorker(env);
    // Wrangler does not fire Cron Triggers by itself, so retries need this nudge.
    const cron = setInterval(() => {
      fetch(`${env.VPS_BASE_URL}/cdn-cgi/handler/scheduled`).catch(() => undefined);
    }, 60_000);
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      process.on(signal, () => {
        web.kill(signal);
        worker.kill(signal);
      });
    }
    const code = await new Promise<number>((resolve) =>
      worker.on("exit", (status) => resolve(status ?? 0)),
    );
    clearInterval(cron);
    web.kill();
    process.exitCode = code;
  });
}
