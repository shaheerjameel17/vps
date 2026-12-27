// `pnpm test:db` (ENG-002 §1): tests against real PostgreSQL, in files named *.db-test.ts.
// Kept apart from vitest.config.ts, so that `pnpm test` needs no Docker.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "db",
    include: [
      "{apps,packages,server}/**/tests/**/*.db-test.ts",
      "ops/tests/*.db-test.ts",
    ],
    globalSetup: ["ops/db/test-template.ts"],
    pool: "forks",
    // Each worker keeps a handful of connections open, and two worktrees share one server.
    maxWorkers: 4,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
