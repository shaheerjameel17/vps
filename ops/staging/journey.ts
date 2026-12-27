// pnpm staging:journey [address]: the main path as the Owner of the sample company, in a
// headless browser, in light and in dark (PLT-2). Pictures go to coverage/staging, which Git
// ignores. Every run leaves one project of its own in the sample company.
import { randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect as playwrightExpect } from "@playwright/test";
import type { Browser, Page } from "playwright";
import { createTenants } from "@vps/test-kit";
import { repositoryRoot } from "../environment";
import { main } from "../run";
import { newContext, signInOn, withBrowser } from "./browser";
import { sampleOwner } from "./sample";
import { guardOutput } from "./settings";
import { readTarget, type Target } from "./target";

const expect = playwrightExpect.configure({ timeout: 20_000 });
const pictures = join(repositoryRoot, "coverage/staging");
const [company] = createTenants("S");

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).last();
const go = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).first().click();
const save = async (page: Page, name: string) => {
  await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
const passed = (what: string) => console.log(`  passed  ${what}`);

/** Without a browser: what every answer carries. */
async function checkHeaders({ base, isLocal }: Target): Promise<void> {
  for (const path of ["/", "/sign-in", "/health", "/v1/unknown"]) {
    const { headers } = await fetch(new URL(path, base));
    expect(headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(headers.get("x-powered-by")).toBeNull();
    if (isLocal) continue;
    expect(headers.get("strict-transport-security")).toContain("max-age=31536000");
    expect(headers.get("x-robots-tag")).toBe("noindex");
  }
  passed(`security headers${isLocal ? "" : " and noindex"} on pages, files and API`);
}

async function journey(browser: Browser, target: Target, theme: "light" | "dark") {
  const { base, isLocal, samplePassword } = target;
  const run = randomBytes(3).toString("hex");
  const project = `Headless check ${run}`;
  const context = await newContext(browser, { colorScheme: theme });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const refused: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) refused.push("one");
  });
  page.on("pageerror", () => void refused.push("an error in a script"));
  const picture = (name: string) =>
    page.screenshot({ path: join(pictures, `${theme}-${name}.png`) });
  const step = (what: string) => passed(`${theme}: ${what}`);
  try {
    await signInOn(page, base, sampleOwner, "a-wrong-password-of-somebody");
    await expect(
      page.getByText("The email address or the password is not"),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await picture("wrong-password");
    step("a wrong password is refused");

    if (!isLocal) {
      await page.goto(new URL("/sign-up", base).href);
      await page.getByLabel("Full name").fill("Some Stranger");
      await page.getByLabel("Work email").fill(`stranger-${run}@example.com`);
      await page.getByLabel("Password").fill("a-long-password-of-a-stranger");
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(page.getByText("An invitation is needed to sign up.")).toBeVisible();
      await picture("sign-up-closed");
      step("sign-up is closed");
    }

    await signInOn(page, base, sampleOwner, samplePassword);
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
    step("signed in");

    await go(page, "Projects");
    await button(page, "New project").click();
    await page.getByRole("radio", { name: "Internal" }).click({ force: true });
    await page.getByLabel("Name").fill(project);
    await page.getByLabel("Code").fill(`HC${run.toUpperCase()}`);
    await page.getByRole("radio", { name: "Confirmed" }).click({ force: true });
    // Far away, where neither the sample data nor an earlier run has any work.
    await page
      .getByRole("group", { name: "Dates" })
      .getByRole("spinbutton")
      .first()
      .click();
    const month = `${String(randomInt(1, 13)).padStart(2, "0")}${randomInt(2030, 2090)}`;
    await page.keyboard.type(`01${month}28${month}`);
    await save(page, "Create project");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(project);
    step("made a project");

    await page.getByRole("tab", { name: "Staffing" }).click();
    const people = company.people.filter(({ status }) => status === "active");
    const person = people[theme === "light" ? 8 : 9]?.fullName ?? "";
    const allocate = async (percent: string) => {
      await button(page, "Allocate").click();
      const box = page.getByRole("combobox", { name: "Person" });
      await box.fill(person);
      await page.getByRole("option", { name: person }).first().click();
      await page.getByLabel("Percent of their working time").fill(percent);
    };
    await allocate("80");
    await save(page, "Allocate");
    step("allocated 80% of a person");
    await allocate("50");
    await expect(page.getByText("More work than time")).toBeVisible();
    await expect(
      page.getByRole("dialog").getByRole("button", { name: "Allocate", exact: true }),
    ).toBeDisabled();
    await picture("more-work-than-time");
    step("50% more is refused, with the reason on the screen");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await go(page, "Planner");
    const planner = page.getByRole("grid", { name: "Resource planner" });
    await expect(planner.getByRole("row").nth(5)).toBeVisible();
    await picture("planner");
    step("the planner shows people");

    await page.goto(new URL("/settings/members", base).href);
    await button(page, "Invite").click();
    await page.getByLabel("Full name").fill(`Guest ${run}`);
    await page.getByLabel("Work email").fill(`guest-${run}@example.com`);
    await save(page, "Send invitation");
    await expect(page.getByText(`guest-${run}@example.com`)).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await picture("invited");
    step("an invitation shows no error, although no mail leaves");

    await page.getByRole("button", { name: "Olive Owner", exact: true }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in/);
    await page.goto(new URL("/projects", base).href);
    await expect(page).toHaveURL(/\/sign-in/);
    step("signed out, and the pages are closed again");
    expect(refused).toEqual([]);
  } catch (error) {
    await picture("failed").catch(() => undefined);
    throw error;
  } finally {
    await context.close();
  }
}

guardOutput();
await main(async () => {
  const target = readTarget(process.argv[2]);
  mkdirSync(pictures, { recursive: true });
  await checkHeaders(target);
  await withBrowser(async (browser) => {
    await Promise.all([
      journey(browser, target, "light"),
      journey(browser, target, "dark"),
    ]);
  });
  console.log("The main path works.");
});
