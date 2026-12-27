// `pnpm test:e2e` (ENG-002 §1): the product as a person uses it, in the Worker runtime. Always
// headless. It needs the local services, and uses a port and a database of its own.
import { defineConfig } from "@playwright/test";
import { join } from "node:path";
import { readEnvironment } from "../../ops/environment";

const checkout = new URL(readEnvironment().VPS_BASE_URL ?? "");
const baseURL = `http://localhost:${Number(checkout.port) + 5}`;

export default defineConfig({
  testDir: "tests/e2e",
  // Not "spec" or "test": those are Vitest's.
  testMatch: "*.e2e.ts",
  outputDir: "node_modules/.playwright",
  // One Worker and one mail catcher; each test makes its own people.
  workers: 3,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL,
    headless: true,
    locale: "en-GB",
    trace: "retain-on-failure",
    // A step that cannot happen fails at once, not after the time of the whole test.
    actionTimeout: 10_000,
  },
  webServer: {
    command: "node --import tsx ops/e2e-server.ts",
    cwd: join(import.meta.dirname, "../.."),
    env: { E2E_BASE_URL: baseURL },
    url: `${baseURL}/health`,
    timeout: 60_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
  },
});
