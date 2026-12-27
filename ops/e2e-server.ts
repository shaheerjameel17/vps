// The server of `pnpm test:e2e`: the Worker with the built web app, on a port and a database of
// its own, with the two sample companies in it. Playwright starts and stops it.
import { seedTenants } from "@vps/test-kit";
import { dropDatabase, ensureDatabase, ensureRoles, withClient } from "./db/admin";
import { migrate, readMigrations } from "./db/migrations";
import { urlsFor } from "./db/test-template";
import { startWorker } from "./dev";
import { databaseName, databaseUrls, readEnvironment } from "./environment";
import { main } from "./run";

await main(async () => {
  const env = readEnvironment();
  const name = `${databaseName(databaseUrls(env).owner)}_e2e`;
  const urls = urlsFor(name);
  await withClient(urls.admin, async (admin) => {
    await ensureRoles(admin, urls);
    await dropDatabase(admin, name);
    await ensureDatabase(admin, urls);
  });
  await withClient(urls.owner, async (owner) => {
    await migrate(owner, readMigrations());
    await seedTenants((text, values) => owner.query(text, values), "S");
  });
  const worker = startWorker({
    ...env,
    DATABASE_URL: urls.app,
    DATABASE_MAINTENANCE_URL: urls.maintenance,
    VPS_BASE_URL: process.env.E2E_BASE_URL ?? "",
    VPS_INSPECTOR_PORT: String(Number(new URL(process.env.E2E_BASE_URL ?? "").port) + 1),
    SIGN_UP_OPEN: "true",
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => worker.kill(signal));
  }
  process.exitCode = await new Promise<number>((resolve) =>
    worker.on("exit", (status) => resolve(status ?? 0)),
  );
});
