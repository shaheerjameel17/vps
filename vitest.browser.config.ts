// `pnpm test:browser` (Linear PLT-80): the story run in a real Chromium, which has the
// layout and painting that jsdom lacks. Like vitest.stories.config.ts, it is not one of the
// projects of vitest.config.ts, so `pnpm test` does not run it.
import { playwright } from "@vitest/browser-playwright";
import type { BrowserCommand } from "vitest/node";
import { defineConfig } from "vitest/config";

type CdpSessionLike = {
  send: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
};

const cdpSessions = new WeakMap<object, CdpSessionLike>();

/**
 * Throttles Chromium's main thread via CDP `Emulation.setCPUThrottlingRate` so slow-runner
 * overlay timing flakes can be reproduced and guarded against in CI (Linear PLT-88).
 */
const setCpuThrottlingRate: BrowserCommand<[rate: number]> = async (ctx, rate) => {
  const page = (
    ctx as unknown as {
      page: object;
      context: { newCDPSession: (p: object) => Promise<CdpSessionLike> };
    }
  ).page;
  const context = (
    ctx as unknown as {
      context: { newCDPSession: (p: object) => Promise<CdpSessionLike> };
    }
  ).context;
  let cdp = cdpSessions.get(page);
  if (!cdp) {
    cdp = await context.newCDPSession(page);
    cdpSessions.set(page, cdp);
  }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
};

/**
 * Emulates the user's contrast settings, so the outlines that ENG-006 §22.1 brings back can
 * be measured in the browser (Linear PLT-155). `null` puts a setting back.
 */
const emulateContrast: BrowserCommand<
  [
    settings: {
      forcedColors?: "active" | "none" | null;
      contrast?: "more" | "no-preference" | null;
    },
  ]
> = async (ctx, settings) => {
  await (
    ctx as unknown as {
      page: { emulateMedia: (options: Record<string, unknown>) => Promise<void> };
    }
  ).page.emulateMedia(settings);
};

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
      commands: { setCpuThrottlingRate, emulateContrast },
      // A desktop window: Vitest's own default is the width of a phone.
      viewport: { width: 1280, height: 720 },
      screenshotFailures: false,
    },
  },
});
