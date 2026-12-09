// `pnpm test:stories` (Linear PLT-68). Kept apart from vitest.config.ts, so that
// `pnpm test` does not run it: the file is not one of that config's projects.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "stories",
    root: "apps/docs",
    include: ["story-tests/*.run.tsx"],
    environment: "jsdom",
    setupFiles: ["story-tests/setup.ts"],
    // The component and token CSS, so that visibility and computed styles are real.
    css: true,
    testTimeout: 20_000,
    reporters: ["default", "./story-tests/totals-reporter.ts"],
  },
});
