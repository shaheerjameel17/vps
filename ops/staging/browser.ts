// A headless browser for the checks of staging. Never a visible one.
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

export async function withBrowser<Result>(
  work: (browser: Browser) => Promise<Result>,
): Promise<Result> {
  const browser = await chromium.launch({ headless: true });
  try {
    return await work(browser);
  } finally {
    await browser.close();
  }
}

export async function signInOn(
  page: Page,
  base: URL,
  email: string,
  password: string,
): Promise<void> {
  await page.goto(new URL("/sign-in", base).href);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export const newContext = (
  browser: Browser,
  options: Parameters<Browser["newContext"]>[0] = {},
): Promise<BrowserContext> =>
  browser.newContext({
    locale: "en-GB",
    viewport: { width: 1440, height: 900 },
    ...options,
  });
