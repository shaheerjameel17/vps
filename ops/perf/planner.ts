// How smoothly the planner scrolls (ARC-008 §3, ADR-010): the built app in the Worker runtime,
// tier M (200 people × 12 weeks), in headless Chromium with a real mouse wheel.
import { chromium, type Page } from "@playwright/test";
import { createTenants, seedPassword } from "@vps/test-kit";
import { once } from "node:events";
import { startWorker } from "../dev";
import { readEnvironment } from "../environment";
import { run } from "../run";
import { withSeededDatabase } from "./product";

/** ARC-008 §3: no frame of planner scrolling takes longer. */
export const longestFrame = 50;
const wheelStep = 120;

type Recording = { frames: number[]; longTasks: number[] };

/** Runs in the page, so it is text: this folder has no browser types. */
const startRecording = `{
  const recording = { frames: [], longTasks: [] };
  const observer = new PerformanceObserver((list) =>
    recording.longTasks.push(...list.getEntries().map(({ duration }) => duration)));
  observer.observe({ entryTypes: ["longtask"] });
  let last = null;
  let isRunning = true;
  requestAnimationFrame(function frame(now) {
    if (last !== null) recording.frames.push(now - last);
    last = now;
    if (isRunning) requestAnimationFrame(frame);
  });
  globalThis.stopRecording = () => {
    isRunning = false;
    observer.disconnect();
    return recording;
  };
}`;
const lastRowAfterFrame = `new Promise((resolve) => requestAnimationFrame(() =>
  resolve([...document.querySelectorAll("[role=grid] [role=row]")].at(-1).getBoundingClientRect().top)))`;

/** Turns the wheel once per frame until the end is reached, and records every frame. */
async function scroll(page: Page, direction: 1 | -1): Promise<Recording> {
  await page.evaluate(startRecording);
  for (let still = 0, before = NaN; still < 5;) {
    await page.mouse.wheel(0, direction * wheelStep);
    const position = await page.evaluate<number>(lastRowAfterFrame);
    still = position === before ? still + 1 : 0;
    before = position;
  }
  return page.evaluate<Recording>("stopRecording()");
}

export async function plannerScroll(rounds: number) {
  run("pnpm", ["exec", "turbo", "run", "build", "--filter=@vps/web"]);
  const env = readEnvironment();
  const port = Number(new URL(env.VPS_BASE_URL ?? "").port) + 7;
  const baseUrl = `http://localhost:${port}`;
  const recordings: Recording[] = [];
  await withSeededDatabase("M", async (urls) => {
    const worker = startWorker({
      ...env,
      DATABASE_URL: urls.app,
      DATABASE_MAINTENANCE_URL: urls.maintenance,
      VPS_BASE_URL: baseUrl,
      VPS_INSPECTOR_PORT: String(port + 1),
    });
    const browser = await chromium.launch({ headless: true });
    try {
      const isUp = () =>
        fetch(`${baseUrl}/health`).then(
          ({ ok }) => ok,
          () => false,
        );
      while (!(await isUp())) await new Promise((resolve) => setTimeout(resolve, 200));
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const owner = createTenants("M")[0].people.find(
        ({ fullName }) => fullName === "Olive Owner",
      );
      await page.goto(`${baseUrl}/planner`);
      await page.getByLabel("Email").fill(owner?.email ?? "");
      await page.getByLabel("Password").fill(seedPassword);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      const grid = page.getByRole("grid", { name: "Resource planner" });
      await grid.waitFor();
      // A page has 100 people, and the budget speaks of 200.
      const answer = page.waitForResponse(/planner\?/);
      await page.getByRole("button", { name: "Show more people" }).click();
      await answer;
      await page.waitForTimeout(1000);
      await page.evaluate("scrollTo(0, 0)");
      await page.mouse.move(720, 500);
      const size = await grid.evaluate((element) => ({
        rows: element.querySelectorAll("[role=row]").length,
        elements: element.querySelectorAll("*").length,
      }));
      console.log(`\n## Planner scroll, 200 people × 12 weeks\n`);
      console.log(`${size.rows} rows, ${size.elements} elements\n`);
      for (let round = 0; round < rounds; round += 1) {
        recordings.push(await scroll(page, 1), await scroll(page, -1));
      }
    } finally {
      await browser.close();
      worker.kill("SIGTERM");
      await once(worker, "exit");
    }
  });
  const frames = recordings.flatMap((entry) => entry.frames).toSorted((a, b) => a - b);
  const longTasks = recordings.flatMap((entry) => entry.longTasks);
  const at = (share: number) =>
    Math.round((frames[Math.ceil(frames.length * share) - 1] ?? 0) * 10) / 10;
  return {
    frames: frames.length,
    p50: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
    longest: at(1),
    overBudget: frames.filter((frame) => frame > longestFrame).length,
    longTasks: longTasks.length,
    longestTask: Math.round(Math.max(0, ...longTasks)),
  };
}
