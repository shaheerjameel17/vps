// `pnpm test:browser` (Linear PLT-80): the story run in a real Chromium, which has the
// layout and painting that jsdom lacks. Like vitest.stories.config.ts, it is not one of the
// projects of vitest.config.ts, so `pnpm test` does not run it.
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Found by the browser only once it runs, and Vite would then reload the tests.
  optimizeDeps: { include: ["react-dom/client"] },
  test: {
    name: "browser",
    root: "apps/docs",
    include: ["browser-tests/*.run.tsx"],
    setupFiles: ["browser-tests/setup.ts"],
    testTimeout: 40_000,
    // Two files at a time on any machine. The default on a two-core CI runner is one, and
    // each of the four waits out the real toast timeout.
    maxWorkers: 2,
    reporters: ["default", "./story-tests/totals-reporter.ts"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
      instances: [{ browser: "chromium" }],
      // A desktop window: Vitest's own default is the width of a phone.
      viewport: { width: 1280, height: 720 },
      screenshotFailures: false,
    },
  },
});
