// What each role sees of the slice (DOM-009, GOV-006 D-081), and what happens when two people
// change the same task (ARC-002 §5).
import type { Page } from "@playwright/test";
import {
  addressOf,
  first,
  newPage,
  openAs,
  openCell,
  second,
  expect,
  test,
} from "./support";

const project = "Acorn Books website";
const sidebar = (page: Page) =>
  page.getByRole("navigation", { name: "Primary" }).getByRole("link");

test("DOM-009 D-081 a Member sees names and emails of colleagues, and no more", async ({
  page,
  browser,
}) => {
  const owner = await newPage(browser);
  await openAs(owner, first, "Olive Owner");
  const colleague = await addressOf(owner, "/people", "Ada Berg");
  const staffing = `${await addressOf(owner, "/projects", project)}/staffing`;
  const client = await addressOf(owner, "/clients", "Acorn Books");

  await openAs(page, first, "Morgan Member");
  await expect(sidebar(page)).toHaveText(["My work", "Projects", "People", "Settings"]);
  const answer = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/v1/people",
  );
  await page.getByRole("link", { name: "People" }).click();
  const { items } = (await (await answer).json()) as { items: object[] };
  expect(items.length).toBeGreaterThan(20);
  const known = new Set(["fullName", "workEmail"]);
  for (const item of items) {
    expect(Object.keys(item).filter((field) => !known.has(field))).toEqual([]);
  }
  await expect(page.getByRole("columnheader")).toHaveText(["Name", "Work email"]);
  await expect(page.getByRole("main").getByRole("link")).toHaveCount(0);

  // No address leads further than the lists do.
  for (const path of [colleague, client, staffing, "/planner", "/clients"]) {
    await page.goto(path);
    const refusal = /Page not found|You do not have access to this page/;
    await expect(page.getByRole("heading", { name: refusal }), path).toBeVisible();
  }
});

test("DOM-009 an Admin sees the planner, and nothing that changes it", async ({
  page,
}) => {
  await openAs(page, first, "Alex Admin", "/planner");
  await openCell(page.getByRole("gridcell", { name: /Greta Abbott/ }).nth(5));
  await expect(page.getByText(/· Capacity /)).toBeVisible();
  await expect(page.getByRole("button", { name: /Allocate/ })).toHaveCount(0);
  await page.goto(`${await addressOf(page, "/projects", project)}/staffing`);
  await expect(page.getByRole("heading", { name: "Staffing needs" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Allocate|New staffing need|Actions for/ }),
  ).toHaveCount(0);
});

test("ARC-002 an edit that fails is taken back, and a conflict keeps both versions apart", async ({
  page,
  browser,
}) => {
  await openAs(page, second, "Olive Owner", "/projects");
  await page.getByRole("main").getByRole("link").first().click();
  await page.getByRole("tab", { name: "Tasks" }).click();
  const title = `Check the fonts ${Date.now()}`;
  await page.getByLabel("New task").fill(title);
  await page.keyboard.press("Enter");
  const row = page.getByRole("row", { name: title });
  const status = row.getByRole("button", { name: /^Status of/ });
  await expect(status).toHaveAccessibleName(/Todo/);
  const setStatus = async (name: string) => {
    await status.click();
    await page.getByRole("menuitem", { name }).click();
  };

  // The change shows while the server has not answered, and goes when it refuses.
  let refuse = () => {};
  const held = new Promise<void>((resolve) => (refuse = resolve));
  const command = "**/v1/commands/delivery.changeTaskStatus";
  await page.route(command, async (route) => {
    await held;
    await route.abort();
  });
  await setStatus("In progress");
  await expect(status).toHaveAccessibleName(/In progress/);
  refuse();
  await expect(status).toHaveAccessibleName(/Todo/);
  await expect(page.getByRole("alert")).toBeVisible();
  await page.unroute(command);

  // Somebody else changes the task that is open here.
  const address = (await row.getByRole("link").getAttribute("href")) ?? "";
  await page.goto(address);
  const priority = page.getByRole("button", { name: /^Priority/ });
  await expect(priority).toBeVisible();
  const other = await newPage(browser);
  await openAs(other, second, "Olive Owner", address);
  await other.getByRole("button", { name: /^Priority/ }).click();
  await other.getByRole("menuitemradio", { name: "High" }).click();
  await other.reload();
  await expect(other.getByRole("button", { name: /^Priority.*High/ })).toBeVisible();

  // Their version shows, ours is kept, and we choose.
  await priority.click();
  await page.getByRole("menuitemradio", { name: "Low" }).click();
  await expect(page.getByText(/Somebody else changed .* first/)).toBeVisible();
  await expect(priority).toHaveAccessibleName(/High/);
  await page.getByRole("button", { name: "Apply my change" }).click();
  await expect(priority).toHaveAccessibleName(/Low/);
  await other.reload();
  await expect(other.getByRole("button", { name: /^Priority.*Low/ })).toBeVisible();
});
