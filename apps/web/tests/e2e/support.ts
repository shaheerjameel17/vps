import {
  expect,
  test as base,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import jsQR from "jsqr";
import { createTenants, seedPassword } from "@vps/test-kit";
import { withClient } from "../../../../ops/db/admin";
import { urlsFor } from "../../../../ops/db/test-template";
import {
  databaseName,
  databaseUrls,
  readEnvironment,
  withDatabase,
} from "../../../../ops/environment";

const environment = readEnvironment();
const { owner: ownerUrl } = databaseUrls(environment);

/**
 * The tests sign in more often from one address than the limits allow in a minute, so each
 * starts with none counted. The limits have their own tests in apps/api.
 */
export const test = base.extend<{ freshLimits: undefined }>({
  freshLimits: [
    // Playwright reads the first parameter, so it has to be this empty pattern.
    async ({}, use) => {
      const name = `${databaseName(ownerUrl)}_e2e`;
      await withClient(withDatabase(urlsFor(name).admin, name), (admin) =>
        admin.query(
          "delete from identity.auth_rate_limit; delete from kernel.rate_limit",
        ),
      );
      await use(undefined);
    },
    { auto: true },
  ],
  page: async ({ page }, use) => {
    const refused: string[] = [];
    page.on("console", (message) => {
      if (message.text().includes("Content Security Policy"))
        refused.push(message.text());
    });
    await use(page);
    expect(refused, "what the security policy refused").toEqual([]);
  },
});
export { expect };

export const password = "a-long-local-password";

/** A new address for each run, so that a repeated run meets nobody it knows. */
export const newAddress = (name: string) =>
  `${name}-${randomBytes(4).toString("hex")}@example.com`;

const mailUrl = environment.MAIL_HTTP_URL;

const startedAt = Date.now();

/** Reads the mail catcher until the link arrives (it is sent by a job, after the answer). */
export async function linkFromMail(address: string, page: string): Promise<string> {
  let link = "";
  await expect(async () => {
    const search = `${mailUrl}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`;
    const { messages } = (await (await fetch(search)).json()) as {
      messages: { ID: string; Created: string }[];
    };
    // Newest first. The sample people also have mail from earlier runs.
    for (const { ID, Created } of messages) {
      if (link || Date.parse(Created) < startedAt) break;
      const response = await fetch(`${mailUrl}/api/v1/message/${ID}`);
      const { Text } = (await response.json()) as { Text: string };
      link = new RegExp(`\\S+/${page}#token=\\S+`).exec(Text)?.[0] ?? link;
    }
    expect(link).not.toBe("");
  }).toPass({ timeout: 15_000 });
  return link;
}

/** What a camera reads in a QR code, from the pixels on the screen. */
export async function readQrCode(page: Page, code: Locator): Promise<string | undefined> {
  const image = (await code.screenshot()).toString("base64");
  const { pixels, width, height } = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context?.drawImage(bitmap, 0, 0);
    const read = context?.getImageData(0, 0, bitmap.width, bitmap.height).data ?? [];
    return { pixels: [...read], width: bitmap.width, height: bitmap.height };
  }, image);
  return jsQR(Uint8ClampedArray.from(pixels), width, height, {
    inversionAttempts: "dontInvert",
  })?.data;
}

/** From the sign-up page to being signed in. */
export async function signUp(page: Page, name: string, email: string): Promise<void> {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(`We have sent an email to ${email}`)).toBeVisible();
  await page.goto(await linkFromMail(email, "verify-email"));
  await expect(page.getByText("Your email address is confirmed.")).toBeVisible();
  // The one-time token does not stay in the address.
  expect(new URL(page.url()).hash).toBe("");
  await page.getByRole("link", { name: "Sign in to continue" }).click();
  await signIn(page, email);
}

export async function signIn(
  page: Page,
  email: string,
  secret = password,
): Promise<void> {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(secret);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

/** Opens an item of the menu behind a button. */
export async function choose(page: Page, button: string | RegExp, item: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

/** The two sample companies, and somebody of theirs who can sign in. */
export const [first, second] = createTenants("S");
export function seeded(organization: typeof first, fullName: string) {
  const person = organization.people.find((entry) => entry.fullName === fullName);
  if (!person?.email) throw new Error(`There is no ${fullName} in the sample company.`);
  return person as typeof person & { email: string };
}

/** Signs a person of a sample company in, and opens an address. */
export async function openAs(
  page: Page,
  organization: typeof first,
  fullName: string,
  path = "/my-work",
): Promise<void> {
  await page.goto(path);
  await signIn(page, seeded(organization, fullName).email, seedPassword);
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
}

/**
 * Opens the details of a planner cell. A scroll closes details that are open, and a click
 * that has to scroll first is faster than its own scroll event. So the scroll comes before.
 */
export async function openCell(cell: Locator): Promise<void> {
  await cell.scrollIntoViewIfNeeded();
  await cell.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await cell.click();
}

/** The address behind a link of a list. */
export async function addressOf(page: Page, list: string, name: string): Promise<string> {
  await page.goto(list);
  const link = page.getByRole("main").getByRole("link", { name, exact: true });
  return (await link.getAttribute("href")) ?? "";
}

/**
 * Everything that can be pressed or typed into is reached with Tab alone, or lies in a widget
 * that is entered with Tab and moved through with the arrow keys (ENG-006 §8).
 */
export async function expectKeyboardReach(page: Page): Promise<void> {
  // From wherever the focus is, once around: past the end, Tab starts again at the top.
  for (let isNew = true; isNew;) {
    await page.keyboard.press("Tab");
    isNew = await page.evaluate(() => {
      const focused = document.activeElement;
      const wasReached = focused?.hasAttribute("data-reached") ?? false;
      if (focused !== document.body) focused?.setAttribute("data-reached", "");
      return !wasReached;
    });
  }
  const missed = await page.evaluate(() => {
    const widgets =
      "[role=grid],[role=treegrid],[role=radiogroup],[role=tablist],[role=toolbar],[role=group]:has([role=combobox])";
    const isShown = (element: Element) =>
      element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
      !element.closest("[inert],[aria-hidden=true]") &&
      element.getBoundingClientRect().width > 1;
    const stops = document.querySelectorAll(
      "a[href],button:not(:disabled),input:not(:disabled),textarea,[role=button],[role=grid]",
    );
    const missing = [...stops].filter((stop) => {
      const widget = stop.closest(widgets) ?? stop;
      return (
        isShown(stop) &&
        !widget.hasAttribute("data-reached") &&
        !widget.querySelector("[data-reached]")
      );
    });
    for (const seen of document.querySelectorAll("[data-reached]")) {
      seen.removeAttribute("data-reached");
    }
    return missing.map((element) => element.outerHTML.slice(0, 200));
  });
  expect(missed, `${page.url()} by keyboard`).toEqual([]);
}

type AxeResult = { violations: { id: string; nodes: { html: string }[] }[] };

// axe-core comes with the documentation's accessibility addon.
const fromDocs = createRequire(new URL("../../../docs/package.json", import.meta.url));
const axeSource = readFileSync(
  createRequire(fromDocs.resolve("@storybook/addon-a11y/package.json")).resolve(
    "axe-core/axe.min.js",
  ),
  "utf8",
);

/** No accessibility problem on what is shown now, in light and in dark (ENG-006 §8). */
export async function expectAccessible(page: Page): Promise<void> {
  // A page that is still loading has nothing to check yet.
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    // Colours change with a short transition.
    await page.evaluate(() =>
      Promise.allSettled(document.getAnimations().map((animation) => animation.finished)),
    );
    await page.evaluate(axeSource);
    const { violations } = await page.evaluate(async () => {
      const { axe } = globalThis as unknown as { axe: { run: () => Promise<AxeResult> } };
      // React Aria reads a busy button out with a hidden element that names it, and removes
      // it a few seconds later. By then the button is often gone, so wait for both to be.
      const isAnnouncing = () =>
        document.querySelector("[data-live-announcer] [role=img]") !== null;
      for (;;) {
        while (isAnnouncing()) await new Promise((resolve) => setTimeout(resolve, 100));
        const result = await axe.run();
        if (!isAnnouncing()) return result;
      }
    });
    expect(
      violations.map(
        ({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(" ")}`,
      ),
      `${page.url()} in ${colorScheme}`,
    ).toEqual([]);
  }
}
