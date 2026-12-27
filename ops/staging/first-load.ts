/// <reference lib="dom" />
// How long the first page takes in a browser that has nothing yet (ARC-008 §3), from where this
// computer is, and how long it would take if the files came from the nearest Cloudflare city
// and not from the Worker beside the database.
import { existsSync } from "node:fs";
import { extname, join } from "node:path";
import { setTimeout } from "node:timers/promises";
import type { Browser, BrowserContext } from "playwright";
import { repositoryRoot } from "../environment";
import { newContext, signInOn, withBrowser } from "./browser";
import { percentiles } from "./numbers";
import type { Target } from "./target";
import { createTenants } from "@vps/test-kit";

const built = join(repositoryRoot, "apps/web/dist");

type Load = {
  /** Largest contentful paint: when the page looks finished. */
  painted: number;
  /** The first byte of the page itself. */
  firstByte: number;
  /** One way there and back to the nearest Cloudflare city. */
  nearby: number;
  kilobytes: number;
  files: number;
  /** How long each file took to arrive once its first byte was there. */
  downloads: Record<string, number>;
};

/** Runs in the page. No named function inside: tsx wraps those in a helper of its own. */
async function readLoad(): Promise<Load> {
  const painted = await new Promise<number>((resolve) => {
    let latest = 0;
    new PerformanceObserver((list) => {
      for (const { startTime } of list.getEntries()) latest = startTime;
    }).observe({ type: "largest-contentful-paint" as "resource", buffered: true });
    window.setTimeout(() => resolve(latest), 500);
  });
  // Node's types, which this file is checked with, know less than a browser has.
  const [pages, files] = ["navigation", "resource"].map((type) =>
    performance.getEntriesByType(type as "resource"),
  ) as unknown as [PerformanceNavigationTiming[], PerformanceNavigationTiming[]];
  const [page] = pages;
  const secureAt = page?.secureConnectionStart || page?.connectEnd || 0;
  return {
    painted,
    firstByte: page?.responseStart ?? 0,
    nearby: secureAt - (page?.connectStart ?? 0),
    kilobytes:
      [...pages, ...files].reduce((sum, file) => sum + file.transferSize, 0) / 1000,
    files: files.length + 1,
    downloads: Object.fromEntries(
      files.map((file) => [
        new URL(file.name).pathname,
        file.responseEnd - file.responseStart,
      ]),
    ),
  };
}

type Near = Pick<Load, "nearby" | "downloads">;

async function load(
  browser: Browser,
  url: string,
  cookies: Awaited<ReturnType<BrowserContext["cookies"]>>,
  near?: Near,
): Promise<Load> {
  // A context of its own has an empty cache and no connection.
  const context = await newContext(browser);
  try {
    await context.addCookies([...cookies]);
    const page = await context.newPage();
    let differs = false;
    if (near) {
      await page.route("**/*", async (route) => {
        const { pathname } = new URL(route.request().url());
        const file = join(built, pathname);
        if (extname(file) === "") return route.continue();
        if (!existsSync(file)) differs = true;
        if (differs) return route.continue();
        // The way to the nearest city, and as long for the file itself as it took from afar.
        await setTimeout(near.nearby + (near.downloads[pathname] ?? 0));
        return route.fulfill({ path: file });
      });
    }
    await page.goto(url, { waitUntil: "networkidle" });
    if (differs) {
      throw new Error(
        "The files built here are not those of the address. Build them first.",
      );
    }
    return await page.evaluate(readLoad);
  } finally {
    await context.close();
  }
}

export async function measureFirstLoad(target: Target, runs: number) {
  return withBrowser(async (browser) => {
    const signedIn = await newContext(browser);
    const page = await signedIn.newPage();
    // Not the Owner: `pnpm staging:journey` needs most of what one address may sign in.
    const email = createTenants("S")[0].people[1]?.email ?? "";
    await signInOn(page, target.base, email, target.samplePassword);
    await page.getByRole("navigation", { name: "Primary" }).waitFor();
    const cookies = await signedIn.cookies();
    await signedIn.close();
    const results = [];
    for (const { name, path, own } of [
      { name: "Sign-in page", path: "/sign-in", own: [] },
      { name: "My work, signed in", path: "/my-work", own: cookies },
    ]) {
      const url = new URL(path, target.base).href;
      const loads: Load[] = [];
      for (let run = 0; run < runs; run += 1) loads.push(await load(browser, url, own));
      const of = (key: Exclude<keyof Load, "downloads">, from = loads) =>
        percentiles(from.map((entry) => entry[key]));
      const typical = loads.toSorted((a, b) => a.painted - b.painted)[
        Math.floor(runs / 2)
      ];
      const near = { nearby: of("nearby").p50, downloads: typical?.downloads ?? {} };
      const nearLoads: Load[] = [];
      for (let run = 0; run < runs; run += 1) {
        nearLoads.push(await load(browser, url, own, near));
      }
      results.push({
        name,
        painted: of("painted"),
        paintedWithNearFiles: of("painted", nearLoads),
        firstByte: of("firstByte").p50,
        nearby: near.nearby,
        kilobytes: of("kilobytes").p50,
        files: of("files").p50,
      });
    }
    return results;
  });
}
